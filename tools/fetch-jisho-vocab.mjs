import { readFile, writeFile } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

const levels = ['n5', 'n4', 'n3', 'n2', 'n1'];
const seeds = [
    '', 'あ', 'い', 'う', 'え', 'お',
    'か', 'き', 'く', 'け', 'こ',
    'さ', 'し', 'す', 'せ', 'そ',
    'た', 'ち', 'つ', 'て', 'と',
    'な', 'に', 'ぬ', 'ね', 'の',
    'は', 'ひ', 'ふ', 'へ', 'ほ',
    'ま', 'み', 'む', 'め', 'も',
    'や', 'ゆ', 'よ',
    'ら', 'り', 'る', 'れ', 'ろ',
    'わ', 'が', 'ぎ', 'ぐ', 'げ', 'ご',
    'ざ', 'じ', 'ず', 'ぜ', 'ぞ',
    'だ', 'で', 'ど', 'ば', 'び', 'ぶ', 'べ', 'ぼ',
    'ぱ', 'ぴ', 'ぷ', 'ぺ', 'ぽ',
    '一', '人', '日', '大', '小', '学', '生', '行', '見', '食', '飲',
    '会', '社', '時', '間', '気', '電', '話', '手', '先', '名', '本',
    '政', '経', '情', '理', '性', '的', '化', '者', '場', '合', '問', '題'
];

const kanaMap = new Map(Object.entries({
    きゃ: 'kya', きゅ: 'kyu', きょ: 'kyo', しゃ: 'sha', しゅ: 'shu', しょ: 'sho',
    ちゃ: 'cha', ちゅ: 'chu', ちょ: 'cho', にゃ: 'nya', にゅ: 'nyu', にょ: 'nyo',
    ひゃ: 'hya', ひゅ: 'hyu', ひょ: 'hyo', みゃ: 'mya', みゅ: 'myu', みょ: 'myo',
    りゃ: 'rya', りゅ: 'ryu', りょ: 'ryo', ぎゃ: 'gya', ぎゅ: 'gyu', ぎょ: 'gyo',
    じゃ: 'ja', じゅ: 'ju', じょ: 'jo', びゃ: 'bya', びゅ: 'byu', びょ: 'byo',
    ぴゃ: 'pya', ぴゅ: 'pyu', ぴょ: 'pyo',
    あ: 'a', い: 'i', う: 'u', え: 'e', お: 'o',
    か: 'ka', き: 'ki', く: 'ku', け: 'ke', こ: 'ko',
    さ: 'sa', し: 'shi', す: 'su', せ: 'se', そ: 'so',
    た: 'ta', ち: 'chi', つ: 'tsu', て: 'te', と: 'to',
    な: 'na', に: 'ni', ぬ: 'nu', ね: 'ne', の: 'no',
    は: 'ha', ひ: 'hi', ふ: 'fu', へ: 'he', ほ: 'ho',
    ま: 'ma', み: 'mi', む: 'mu', め: 'me', も: 'mo',
    や: 'ya', ゆ: 'yu', よ: 'yo',
    ら: 'ra', り: 'ri', る: 'ru', れ: 're', ろ: 'ro',
    わ: 'wa', を: 'o', ん: 'n',
    が: 'ga', ぎ: 'gi', ぐ: 'gu', げ: 'ge', ご: 'go',
    ざ: 'za', じ: 'ji', ず: 'zu', ぜ: 'ze', ぞ: 'zo',
    だ: 'da', ぢ: 'ji', づ: 'zu', で: 'de', ど: 'do',
    ば: 'ba', び: 'bi', ぶ: 'bu', べ: 'be', ぼ: 'bo',
    ぱ: 'pa', ぴ: 'pi', ぷ: 'pu', ぺ: 'pe', ぽ: 'po',
    ぁ: 'a', ぃ: 'i', ぅ: 'u', ぇ: 'e', ぉ: 'o', ゃ: 'ya', ゅ: 'yu', ょ: 'yo',
    ー: '-'
}));

const api = 'https://jisho.org/api/v1/search/words';

async function main() {
    const current = await import(new URL('../data/data.js', import.meta.url));
    const expanded = {};

    for (const level of levels) {
        const byKey = new Map((current.vocabData[level] || []).map((item) => [keyOf(item), item]));
        const batches = chunk(seeds, 8);
        for (const batch of batches) {
            const results = await Promise.all(batch.map((seed) => fetchEntries(level, seed)));
            for (const entries of results) {
            for (const entry of entries) {
                const item = normalizeEntry(entry, level);
                if (!item) continue;
                const key = keyOf(item);
                if (!byKey.has(key)) byKey.set(key, item);
            }
            }
            await delay(250);
        }
        expanded[level] = [...byKey.values()].sort((a, b) => a.reading.localeCompare(b.reading, 'ja'));
        console.log(`${level}: ${expanded[level].length}`);
    }

    const original = await readFile(new URL('../data/data.js', import.meta.url), 'utf8');
    const next = original.replace(
        /export const vocabData = \{[\s\S]*?\n\};\n\nexport const grammarData =/,
        `export const vocabData = ${JSON.stringify(expanded, null, 4)};\n\nexport const grammarData =`
    );
    await writeFile(new URL('../data/data.js', import.meta.url), next, 'utf8');
}

async function fetchEntries(level, seed) {
    const keyword = `#jlpt-${level}${seed ? ` ${seed}` : ''}`;
    const url = `${api}?keyword=${encodeURIComponent(keyword)}`;
    for (let attempt = 1; attempt <= 4; attempt += 1) {
        try {
            const { stdout } = await execFileAsync('powershell', [
                '-NoProfile',
                '-Command',
                `$ProgressPreference='SilentlyContinue'; (Invoke-WebRequest -UseBasicParsing '${url}').Content`
            ], { maxBuffer: 1024 * 1024 * 8, timeout: 60000 });
            const json = JSON.parse(stdout);
            return Array.isArray(json.data) ? json.data : [];
        } catch (error) {
            if (attempt === 4) {
                console.warn(`Skipped ${keyword}: ${error.message}`);
                return [];
            }
            await delay(1000 * attempt);
        }
    }
    return [];
}

function normalizeEntry(entry, level) {
    if (!entry.jlpt?.includes(`jlpt-${level}`)) return null;
    const japanese = entry.japanese?.[0];
    const firstSense = entry.senses?.find((sense) => sense.english_definitions?.length);
    if (!japanese || !firstSense) return null;

    const term = japanese.word || japanese.reading;
    const reading = japanese.reading || term;
    const definitions = firstSense.english_definitions.slice(0, 4).join('; ');
    if (!term || !reading || !definitions) return null;

    return {
        term,
        reading,
        romaji: toRomaji(reading),
        vi: definitions,
        en: definitions,
        example: `Ôn ${term} (${reading}) trong ngữ cảnh ${formatLevel(level)}.`
    };
}

function keyOf(item) {
    return `${item.term}|${item.reading}`;
}

function toRomaji(input) {
    const hira = katakanaToHiragana(input);
    let output = '';
    for (let index = 0; index < hira.length; index += 1) {
        const char = hira[index];
        const pair = hira.slice(index, index + 2);
        if (char === 'っ') {
            const nextPair = kanaMap.get(hira.slice(index + 1, index + 3));
            const nextSingle = kanaMap.get(hira[index + 1]);
            const next = nextPair || nextSingle || '';
            output += next[0] || '';
            continue;
        }
        if (kanaMap.has(pair)) {
            output += kanaMap.get(pair);
            index += 1;
            continue;
        }
        output += kanaMap.get(char) || char;
    }
    return output.replaceAll('-','');
}

function katakanaToHiragana(value) {
    return Array.from(value).map((char) => {
        const code = char.charCodeAt(0);
        return code >= 0x30a1 && code <= 0x30f6 ? String.fromCharCode(code - 0x60) : char;
    }).join('');
}

function formatLevel(level) {
    return `JLPT ${level.toUpperCase()}`;
}

function delay(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

function chunk(items, size) {
    const chunks = [];
    for (let index = 0; index < items.length; index += size) {
        chunks.push(items.slice(index, index + size));
    }
    return chunks;
}

main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});
