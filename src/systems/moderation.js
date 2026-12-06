const CHAR_MAP = {
    '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '6': 'b', '7': 't', '8': 'b', '9': 'g',
    '@': 'a', '$': 's', '!': 'i', '¡': 'i', '|': 'i', '+': 't', '€': 'e', '£': 'e',
    'ç': 'c', 'ğ': 'g', 'ı': 'i', 'ö': 'o', 'ş': 's', 'ü': 'u', 'â': 'a', 'î': 'i', 'û': 'u',
    'q': 'k', 'w': 'v', 'x': 'ks'
};

const BYPASS_REGEX = /(?:^|[\s\W_])([a4@][\s\W_]*[m][\s\W_]*[kqv]|[a4@][\s\W_]*[kq]|[o0][\s\W_]*[cç]|[p][\s\W_]*[i1!][\s\W_]*[cç]|[s5$][\s\W_]*[i1!][\s\W_]*[k]|[s5$][\s\W_]*[g]|[m][\s\W_]*[kq])(?:[\s\W_]|$)/i;
const O_COCUGU_REGEX = /(?:^|[\s\W_])o[\s\._\-\*]*[cç]o[cç]u(?:[gğk][uü]?)?(?:[\s\W_]|$)/i;
const PREFIX_KUFUR_REGEX = /^(siktir|sikis|siker|sikey|sikim|orospu|oruspu|pezevenk|yavsak|amcik|yarrak|yarak|gotveren|kahpe|kaltak|siktimin|siktigimin)/;

const KELIME_BAZLI_KUFURLER_SET = new Set([
    'amk', 'amc', 'amq', 'aq', 'oc', 'oç', 'pic', 'piç', 'sik', 'sg', 'mk', 'mq',
    'got', 'göt', 'amcik', 'amck', 'amcuk',
    'siki', 'sikim', 'sikin', 'sikis', 'siker', 'sikerim', 'sikeyim', 'sikik', 'siktir', 'sktr', 'siktin', 'sokuk', 'sokarim', 'sokam',
    'siktimin', 'siktigimin',
    'yarak', 'yarrak', 'yarag', 'yarrag', 'yarram', 'yaraam',
    'orspu', 'orospu', 'oruspu', 'orosbu', 'orusbu',
    'pezevenk', 'pezeveng', 'pzvnk', 'gavat', 'kaltak', 'kahpe', 'kahbe', 'kancik', 'kevase', 'kaltag',
    'ibne', 'ipne', 'puşt', 'pust', 'yavsak', 'yavşak', 'gotten', 'gotveren', 'götveren', 'gotlek', 'götlek',
    'dalyarak', 'dalyarrak', 'malafat', 'taşak', 'tasak', 'tassak', 'daşak', 'dasak', 'dassak',
    'angut', 'lavuk', 'zibidi', 'haysiyetsiz', 'serefsiz', 'şerefsiz', 'namussuz', 'itoglu', 'kopekoglu',
    'amguard'
]);

const AILE_VE_SAHIS_KUFURLERI = [
    /anan[ıi]?n?\s*(am[ıi]|sik|got|bac|sülale|ecdad|avrad|avrat|mezari)/i,
    /anan[ıi]\s*(sike|sikt|sok|sik|ye)/i,
    /bac[ıi]n[ıi]\s*(sike|sikt|sok|sik)/i,
    /s[uü]l[aâ]len[ıi]\s*(sike|sikt|sok|sik)/i,
    /ecdad[ıi]n[ıi]\s*(sike|sikt|sok|sik)/i,
    /avrad[ıi]n[ıi]\s*(sike|sikt|sok|sik)/i,
    /am[ıi]na\s*(koy|sok|cak|yag|soki|kor|kod|koyd)/i,
    /am\s*(feryad|guard|hosaf)/i,
    /d[oö]l\s*israf/i,
    /am[ıi]n[ıi]\s*(sik|sok|des)/i,
    /g[oö]t[uü]n[eü]\s*(koy|sok|gir)/i
];

function kufurTespitEt(metin, customList = []) {
    if (!metin) return false;

    const cleanMetin = metin
        .replace(/[\u200B-\u200D\uFEFF\u2060\u200E\u200F\u00AD\u034F\u115F\u1160\u17B4\u17B5\u3164\uFFA0]/g, '')
        .normalize('NFKD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/<@!?\d+>|<@&\d+>|<#\d+>|<a?:\w+:\d+>/g, ' ');

    const text = cleanMetin.toLocaleLowerCase('tr-TR');

    let normText = '';
    for (let i = 0; i < text.length; i++) {
        const ch = text[i];
        normText += CHAR_MAP[ch] || ch;
    }

    const cleanPunctuation = normText.replace(/[\._\-\*\~\,\;\:\/\\\|\(\)\[\]\{\}\<\>\+\=\?\^\#\$\%\&\!\@]/g, ' ');
    const dedupedPunct = cleanPunctuation.replace(/(.)\1+/g, '$1');
    const wordsOnly = dedupedPunct.replace(/[^a-z\s]/g, ' ').replace(/\s+/g, ' ').trim();
    const wordsArray = wordsOnly ? wordsOnly.split(' ') : [];
    const strippedText = normText.replace(/(.)\1+/g, '$1').replace(/[^a-z]/g, '');

    if (BYPASS_REGEX.test(normText)) return true;
    if (O_COCUGU_REGEX.test(normText)) return true;

    if (Array.isArray(customList) && customList.length > 0) {
        for (let i = 0; i < customList.length; i++) {
            const cleanCustom = customList[i].toLowerCase().trim();
            if (wordsArray.includes(cleanCustom) || strippedText.includes(cleanCustom)) return true;
        }
    }

    for (let i = 0; i < wordsArray.length; i++) {
        const word = wordsArray[i];
        if (KELIME_BAZLI_KUFURLER_SET.has(word)) return true;
        if (PREFIX_KUFUR_REGEX.test(word)) return true;
    }

    for (let i = 0; i < AILE_VE_SAHIS_KUFURLERI.length; i++) {
        if (AILE_VE_SAHIS_KUFURLERI[i].test(normText)) return true;
    }

    const agirKombinasyonlar = [
        'orospu', 'oruspu', 'orosbu', 'pezevenk', 'pezeveng', 'siktir', 'sikerim', 'sikeyim', 'sikis',
        'amcik', 'aminakoy', 'aminasok', 'aminisik', 'ananisik', 'ananisikeyim', 'bacinisik', 'sulalenisik',
        'yarrak', 'yarram', 'dalyarak', 'gotveren', 'gotten', 'yavsak', 'kahpe', 'kaltak', 'gavat', 'orcocu', 'orospucocu',
        'amkoyim', 'amkoyayim', 'dolisrafi', 'gotlek', 'amguard'
    ];

    for (let agir of agirKombinasyonlar) {
        if (strippedText.includes(agir)) return true;
    }

    return false;
}

const otoCevaplar = [
    { tetikleyiciler: ["sa", "s.a", "selam", "selamun aleyküm", "sea", "selamın aleyküm"], cevaplar: ["Aleykümselam, hoş geldin.", "Selam, hoş geldin."], etiketle: true, tamKelime: true },
    { tetikleyiciler: ["günaydın", "gunaydin", "hayırlı sabahlar"], cevaplar: ["Günaydın, iyi günler.", "Günaydın, hoş geldin."], etiketle: true, tamKelime: false },
    { tetikleyiciler: ["iyi geceler", "iyi akşamlar", "iyi aksamlar", "hayırlı geceler"], cevaplar: ["İyi geceler.", "İyi akşamlar."], etiketle: false, tamKelime: false },
    { tetikleyiciler: ["hg", "hoş geldin", "hoşgeldin"], cevaplar: ["Hoş bulduk, teşekkürler.", "Teşekkür ederim."], etiketle: true, tamKelime: true },
    { tetikleyiciler: ["bb", "görüşürüz", "gorusuruz", "ben kaçar", "çıkıyorum", "allaha emanet", "baybay"], cevaplar: ["Görüşmek üzere.", "Güle güle, yine bekleriz."], etiketle: false, tamKelime: true },
    { tetikleyiciler: ["nasılsın", "naber", "nasilsin", "ne haber", "napıyorsun", "nabıyon"], cevaplar: ["İyiyim, teşekkürler. Sen nasılsın?", "Her şey yolunda, teşekkürler."], etiketle: true, tamKelime: true },
    { tetikleyiciler: ["teşekkürler", "sağ ol", "sağol", "eyvallah", "teşekkür ederim", "eyv"], cevaplar: ["Rica ederim.", "Ne demek, her zaman."], etiketle: true, tamKelime: true },
    { tetikleyiciler: ["lan", "sus", "kes", "aptal", "mal", "salak"], cevaplar: ["Lütfen üslubumuza dikkat edelim.", "Birbirimize karşı daha saygılı olalım."], etiketle: true, tamKelime: true }
];

const allowedLinkDomains = [
    'youtube.com', 'youtu.be', 'twitch.tv', 'kick.com', 'kick.gg', 'spotify.com',
    'discord.com', 'discordapp.com', 'tenor.com', 'giphy.com', 'github.com',
    'instagram.com', 'twitter.com', 'x.com', 'tiktok.com'
];

function isForbiddenLink(content, guildInvites = [], channelId = null, kickWhitelistChannelId = null) {
    if (!content) return false;
    let clean = content;

    // Panelden seçilen Kick link beyaz liste kanalında Kick linkleri (https:// olsa da olmasa da) serbesttir
    if (channelId && kickWhitelistChannelId && channelId === kickWhitelistChannelId) {
        clean = clean.replace(/(?:https?:\/\/)?(?:www\.|clips\.|files\.|stream\.)?kick\.(?:com|gg)(?:\/[^\s]*)?/gi, '');
    }

    const urlPattern = /(https?:\/\/[^\s]+|discord\.gg\/[^\s]+)/gi;
    const matches = clean.match(urlPattern) || [];

    for (let u of matches) {
        let full = u.startsWith('http') ? u : 'https://' + u;
        try {
            const parsed = new URL(full);
            const host = parsed.hostname.toLowerCase().replace(/^www\./, '');

            if (host === 'discord.gg' || (host === 'discord.com' && parsed.pathname.startsWith('/invite/'))) {
                const code = parsed.pathname.split('/').filter(Boolean).pop();
                if (guildInvites.includes(code)) {
                    clean = clean.replace(u, '');
                    continue;
                }
                return true;
            }

            const isAllowed = allowedLinkDomains.some(d => host === d || host.endsWith('.' + d));
            if (!isAllowed) {
                return true;
            } else {
                clean = clean.replace(u, '');
            }
        } catch (e) {
            return true;
        }
    }

    const hiddenInviteRegex = /(?:discord(?:[\s\.\(\[\{\-_\*]+gg|\.com\/invite)[\s\.\(\[\{\-_\*\/]*([a-zA-Z0-9\-]+))/i;
    const m = clean.match(hiddenInviteRegex);
    if (m) {
        const code = m[1];
        if (!guildInvites.includes(code)) return true;
        clean = clean.replace(m[0], '');
    }

    const hiddenLinkRegex = /(?:^|\s)[a-z0-9\-]+(?:\s*[\.\(\[\{]\s*|\s+dot\s+)(?:com|net|org|xyz|gg|top|site|ru|info|link|cc|to)(?:\/|\s|$)/i;
    if (hiddenLinkRegex.test(clean)) return true;

    return false;
}

module.exports = {
    kufurTespitEt,
    otoCevaplar,
    allowedLinkDomains,
    isForbiddenLink
};
