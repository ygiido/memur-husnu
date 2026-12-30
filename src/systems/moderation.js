const CHAR_MAP = {
    '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '6': 'b', '7': 't', '8': 'b', '9': 'g',
    '@': 'a', '$': 's', '!': 'i', '¡': 'i', '|': 'i', '+': 't', '€': 'e', '£': 'e',
    'ç': 'c', 'ğ': 'g', 'ı': 'i', 'İ': 'i', 'ö': 'o', 'ş': 's', 'ü': 'u', 'â': 'a', 'î': 'i', 'û': 'u',
    'w': 'v', 'x': 'ks',
    // Kiril & Yunan homoglyph (benzer harf) atlatma koruması
    'а': 'a', 'е': 'e', 'о': 'o', 'р': 'p', 'с': 'c', 'к': 'k', 'м': 'm', 'т': 't', 'х': 'h', 'у': 'y', 'і': 'i', 'ѕ': 's',
    'α': 'a', 'ε': 'e', 'ο': 'o', 'ρ': 'p', 'κ': 'k', 'ι': 'i'
};

// Yanlış pozitif (False Positive) önleyici masum Türkçe kelimeler — harf dönüşümünden ÖNCE maskelenir!
const SAFE_TURKISH_REGEX = /\b(götür\w*|gotur\w*|sıkıntı\w*|sikinti\w*|sıkıl\w*|sıkış\w*|sıkı\w*|sıkma\w*|sıkça|sık\b|siklet\w*|boks\w*|amca\w*|ampul\w*|amatör\w*|amator\w*|amasya\w*|amaç\w*|amac\w*|amacı\w*|amaci\w*|ocak\w*|yaramaz\w*|yarar\w*|yaralan\w*|yaralı\w*|yarali\w*|yarat\w*|yaran\w*|yarım\w*|yarim\w*|yarın\w*|yarin\w*|yarış\w*|yaris\w*|piknik\w*|picnic\w*|kaltaban\w*|sokul\w*|sokak\w*|soket\w*|sokuş\w*|gök\w*|göz\w*|göster\w*|gönder\w*|gönül\w*|göl\w*|göre\w*|görm\w*|görd\w*|görüş\w*|görev\w*|gövde\w*|ibret\w*|ibrik\w*|ibadet\w*|puşkin\w*|koyun\w*|koyul\w*|koyma\w*|kodla\w*|kodlama\w*|kodu\b|kodun\b)\b/gi;

// Boşluk/noktalama ile ayrılmış küfür atlatmaları (a.m.k, a.q, o ç, p i ç, s i k, g ö t, i b n e, s g, m k vb.)
const BYPASS_REGEX = /(?:^|[\s\W_])([a4@][\s\W_]*[m][\s\W_]*[kqv]|[a4@][\s\W_]*q|[o0][\s\W_]*[cç]|[p][\s\W_]*[i1!][\s\W_]*[cç]|[s5$][\s\W_]*[i1!][\s\W_]*[kq]|[s5$][\s\W_]*[g]|[m][\s\W_]*[kq]|[g9][\s\W_]*[o0ö][\s\W_]*[t7]|[i1!][\s\W_]*[b68][\s\W_]*[n][\s\W_]*[e3]|[p][\s\W_]*[uü][\s\W_]*[s5$ş][\s\W_]*[t7]|[b68][\s\W_]*[o0][\s\W_]*[k])(?:[\s\W_]|$)/i;
const O_COCUGU_REGEX = /(?:^|[\s\W_])o[\s\._\-\*]*[cç]o[cç]u(?:[gğk][uü]?)?(?:[\s\W_]|$)/i;

// Türkçe ekleri kapsayan kök tabanlı küfür regex'i (normal & dedupe kelimelerde çalışır)
const ROOT_KUFUR_REGEX = /^(siktir|sikti|siktig|siktim|sikil|sikis|siker|sikey|sikiy|sikic|sikc|sikim|sikem|sikik|sikko|sikin|sktr|skm|skym|skeyim|orosp|orusp|orosb|orsp|pezeven|pzvnk|yavsa|amcik|amcig|amck|amcuk|yarrak|yarrag|yarram|yarak|yarag|yaraam|dalyar|gotver|gotlek|gotten|goten|gotum|gotun|gotune|gotunu|gotu\b|gote\b|gotler|gotluk|gotsun|gotogl|kahpe|kahbe|kaltak|kaltag|kancik|kancig|kevase|surtuk|fahise|kerhane|gavat|ibne|ipne|pust|picler|picsin|piclik|picin|picim|pici\b|pice\b|picogl|tasak|tassak|tasag|tassag|dasak|dassak|dasag|dassag|amina|amini|aminiz|amkoy|amkya|kodum|kodugum|koyim|koyayim|koyam|sokayim|sokarim|sokam|sokuk|anani|ananin|bacini|bacinin|avradin|sulaleni|ecdadini|ebeni|boktan|boklu|bokum|bokun|boku\b|boklar|serefsiz|haysiyetsiz|namussuz|itoglu|kopekoglu|lavuk|zibidi|angut|amguard|fuck|motherfuck|bitch|asshole|cunt|dickhead|whore|bastard)/;

const KELIME_BAZLI_KUFURLER_SET = new Set([
    'amk', 'amc', 'amq', 'aq', 'aqm', 'oc', 'oç', 'pic', 'piç', 'sik', 'siq', 'siki', 'sg', 'mk', 'mq', 'skm', 'sktr', 'siqtir',
    'got', 'göt', 'goten', 'gotten', 'amcik', 'amck', 'amcuk',
    'yarak', 'yarrak', 'yarag', 'yarrag', 'yarram', 'yaraam', 'dalyarak', 'dalyarrak',
    'orspu', 'orospu', 'oruspu', 'orosbu', 'orusbu',
    'pezevenk', 'pezeveng', 'pzvnk', 'gavat', 'kaltak', 'kahpe', 'kahbe', 'kancik', 'kevase', 'kaltag', 'surtuk', 'fahise',
    'ibne', 'ipne', 'pust', 'puşt', 'yavsak', 'yavşak', 'gotveren', 'götveren', 'gotlek', 'götlek',
    'malafat', 'tasak', 'tassak', 'dasak', 'dassak', 'bok',
    'angut', 'lavuk', 'zibidi', 'haysiyetsiz', 'serefsiz', 'namussuz', 'itoglu', 'kopekoglu', 'amguard',
    'fck', 'fuk', 'stfu', 'wtf', 'bitch', 'slut', 'cunt', 'whore', 'asshole'
]);

const AILE_VE_SAHIS_KUFURLERI = [
    /anan[ıi]?n?\s*(am[ıi]|sik|got|bac|sülale|sulale|ecdad|avrad|avrat|mezari|koy)/i,
    /anan[ıi]\s*(sike|sikt|sok|sik|ye|avrad)/i,
    /bac[ıi]n[ıi]\s*(sike|sikt|sok|sik)/i,
    /s[uü]l[aâ]len[ıi]\s*(sike|sikt|sok|sik)/i,
    /ecdad[ıi]n[ıi]\s*(sike|sikt|sok|sik)/i,
    /avrad[ıi]n[ıi]\s*(sike|sikt|sok|sik)/i,
    /am[ıi]na\s*(koy|sok|cak|yag|soki|kor|kod|koyd|bas)/i,
    /am\s*(feryad|guard|hosaf)/i,
    /d[oö]l\s*israf/i,
    /am[ıi]n[ıi]\s*(sik|sok|des|yala)/i,
    /g[oö]t[uü]n[eü]\s*(koy|sok|gir|ver)/i,
    /s[i1!]kt[i1!]r\s*g[i1!]t/i,
    /a[ğg]z[ıi]na\s*(s[ıi][cç]|ver|sok)/i,
    /y[uü]z[uü]ne\s*(s[ıi][cç]|t[uü]k)/i
];

const AGIR_KOMBINASYONLAR = [
    'orospu', 'oruspu', 'orosbu', 'orusbu', 'pezevenk', 'pezeveng', 'siktir', 'sikerim', 'sikeyim', 'sikiyim', 'sikis', 'sikcem', 'siktimin', 'siktigimin',
    'amcik', 'aminakoy', 'aminasok', 'aminisik', 'ananisik', 'ananisikeyim', 'bacinisik', 'sulalenisik', 'avradinisik', 'ecdadinisik',
    'yarrak', 'yarram', 'yaragim', 'yarragim', 'dalyarak', 'gotveren', 'gotten', 'goten', 'yavsak', 'kahpe', 'kahbe', 'kaltak', 'gavat',
    'orcocu', 'orospucocu', 'amkoyim', 'amkoyayim', 'dolisrafi', 'gotlek', 'amguard', 'tassak', 'dassak', 'tassag', 'dassag',
    'picoglupic', 'kodumun', 'kodugum', 'motherfucker', 'fuckyou'
];

function kufurTespitEt(metin, customList = []) {
    if (!metin) return false;

    const cleanMetin = metin
        .replace(/[\u200B-\u200D\uFEFF\u2060\u200E\u200F\u00AD\u034F\u115F\u1160\u17B4\u17B5\u3164\uFFA0]/g, '')
        .replace(/https?:\/\/[^\s]+/gi, ' ')
        .replace(/<@!?\d+>|<@&\d+>|<#\d+>|<a?:\w+:\d+>/g, ' ')
        .normalize('NFKC');

    // Masum Türkçe kelimeleri harf katlamasından ÖNCE maskele (götürmek, sıkıntı, sıkıldım, boks, ocak, amcam vb.)
    const lowerTr = cleanMetin.toLocaleLowerCase('tr-TR');
    const safeMasked = lowerTr.replace(SAFE_TURKISH_REGEX, ' ');

    let normText = '';
    for (let i = 0; i < safeMasked.length; i++) {
        const ch = safeMasked[i];
        normText += CHAR_MAP[ch] || ch;
    }

    // Birleşik harf aksan kalıntılarını temizle
    normText = normText.normalize('NFKD').replace(/[\u0300-\u036f]/g, '');

    const cleanPunctuation = normText.replace(/[\._\-\*\~\,\;\:\/\\\|\(\)\[\]\{\}\<\>\+\=\?\^\#\$\%\&\!\@`'"]/g, ' ');
    const rawWordsOnly = cleanPunctuation.replace(/[^a-z\s]/g, ' ').replace(/\s+/g, ' ').trim();
    const rawWordsArray = rawWordsOnly ? rawWordsOnly.split(' ') : [];

    const dedupedWordsOnly = rawWordsOnly.replace(/(.)\1+/g, '$1');
    const dedupedWordsArray = dedupedWordsOnly ? dedupedWordsOnly.split(' ') : [];

    const strippedRaw = normText.replace(/[^a-z]/g, '');
    const strippedText = strippedRaw.replace(/(.)\1+/g, '$1');

    if (BYPASS_REGEX.test(normText)) return true;
    if (O_COCUGU_REGEX.test(normText)) return true;

    if (Array.isArray(customList) && customList.length > 0) {
        for (let i = 0; i < customList.length; i++) {
            const cleanCustom = customList[i].toLocaleLowerCase('tr-TR').trim();
            if (!cleanCustom) continue;
            let normCustom = '';
            for (let j = 0; j < cleanCustom.length; j++) {
                normCustom += CHAR_MAP[cleanCustom[j]] || cleanCustom[j];
            }
            const cleanC = normCustom.replace(/[^a-z]/g, '');
            if (cleanC && (rawWordsArray.includes(cleanC) || dedupedWordsArray.includes(cleanC) || strippedRaw.includes(cleanC) || strippedText.includes(cleanC))) {
                return true;
            }
        }
    }

    // Hem ham hem dedupe kelimeleri kontrol et (gotten/yarrak/tassak/amkkk hepsini yakalar!)
    for (let i = 0; i < rawWordsArray.length; i++) {
        const wRaw = rawWordsArray[i];
        if (KELIME_BAZLI_KUFURLER_SET.has(wRaw) || ROOT_KUFUR_REGEX.test(wRaw)) return true;
    }
    for (let i = 0; i < dedupedWordsArray.length; i++) {
        const wDed = dedupedWordsArray[i];
        if (KELIME_BAZLI_KUFURLER_SET.has(wDed) || ROOT_KUFUR_REGEX.test(wDed)) return true;
    }

    for (let i = 0; i < AILE_VE_SAHIS_KUFURLERI.length; i++) {
        if (AILE_VE_SAHIS_KUFURLERI[i].test(normText)) return true;
    }

    for (let i = 0; i < AGIR_KOMBINASYONLAR.length; i++) {
        const agir = AGIR_KOMBINASYONLAR[i];
        if (strippedRaw.includes(agir) || strippedText.includes(agir)) return true;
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
