const path = require('path');
const { createCanvas, loadImage, GlobalFonts } = require('@napi-rs/canvas');
const { PROFILE_THEMES, getThemeById } = require('./src/systems/themes');

// Türkçe karakter destekli Poppins fontlarını kaydet (Render Linux uyumlu)
const fontsDir = path.join(__dirname, 'fonts');
try {
    GlobalFonts.registerFromPath(path.join(fontsDir, 'Poppins-Regular.ttf'), 'Poppins');
    GlobalFonts.registerFromPath(path.join(fontsDir, 'Poppins-SemiBold.ttf'), 'Poppins');
    GlobalFonts.registerFromPath(path.join(fontsDir, 'Poppins-Bold.ttf'), 'Poppins');
} catch (e) {
    console.error('[PROFILE CARD] Font yükleme uyarısı:', e.message);
}

// Avatar & Banner görsel önbelleği (10 dk TTL, maks 80 görsel — sekme geçişlerini ~10x hızlandırır)
const IMAGE_CACHE = new Map();
const IMAGE_CACHE_TTL_MS = 10 * 60 * 1000;
const IMAGE_CACHE_MAX = 80;

// Tamamlanmış PNG kart önbelleği (20 sn TTL, maks 60 kart — tekrar & geri sekme geçişleri 0.05 ms!)
const PNG_RESULT_CACHE = new Map();
const PNG_RESULT_TTL_MS = 20 * 1000;
const PNG_RESULT_MAX = 60;

// Tema bazlı statik arka plan şablon önbelleği (her tema 1 kez çizilip bellekte tutulur)
const STATIC_BASE_CANVASES = new Map();

function drawThemePattern(ctx, W, H, pattern, color) {
    ctx.save();
    if (pattern === 'dots') {
        ctx.fillStyle = color;
        for (let gx = 28; gx < W; gx += 28) {
            for (let gy = 28; gy < H; gy += 28) {
                ctx.fillRect(gx, gy, 2, 2);
            }
        }
    } else if (pattern === 'grid') {
        ctx.strokeStyle = color;
        ctx.lineWidth = 1;
        for (let gx = 32; gx < W; gx += 32) {
            ctx.beginPath();
            ctx.moveTo(gx, 0);
            ctx.lineTo(gx, H);
            ctx.stroke();
        }
        for (let gy = 32; gy < H; gy += 32) {
            ctx.beginPath();
            ctx.moveTo(0, gy);
            ctx.lineTo(W, gy);
            ctx.stroke();
        }
    } else if (pattern === 'crystal') {
        ctx.strokeStyle = color;
        ctx.lineWidth = 1;
        for (let i = -H; i < W + H; i += 46) {
            ctx.beginPath();
            ctx.moveTo(i, 0);
            ctx.lineTo(i + H * 0.65, H);
            ctx.stroke();
        }
        for (let i = -H; i < W + H; i += 92) {
            ctx.beginPath();
            ctx.moveTo(i + H * 0.65, 0);
            ctx.lineTo(i, H);
            ctx.stroke();
        }
    } else if (pattern === 'stripes') {
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.5;
        for (let i = -H; i < W + H; i += 24) {
            ctx.beginPath();
            ctx.moveTo(i, H);
            ctx.lineTo(i + H * 0.75, 0);
            ctx.stroke();
        }
    } else if (pattern === 'cyber') {
        ctx.strokeStyle = color;
        ctx.lineWidth = 1;
        // Yatay neon tarama çizgileri
        for (let gy = 26; gy < H; gy += 26) {
            ctx.beginPath();
            ctx.moveTo(0, gy);
            ctx.lineTo(W, gy);
            ctx.stroke();
        }
        // Sağ altta çapraz neon aksan çizgileri
        ctx.strokeStyle = 'rgba(34, 211, 238, 0.08)';
        for (let gx = 48; gx < W; gx += 64) {
            ctx.beginPath();
            ctx.moveTo(gx, 0);
            ctx.lineTo(gx, H);
            ctx.stroke();
        }
    } else if (pattern === 'luxury') {
        ctx.strokeStyle = color;
        ctx.lineWidth = 1;
        // Zarif elmas / art-deco çapraz ağ
        const step = 54;
        for (let i = -H; i < W + H; i += step) {
            ctx.beginPath();
            ctx.moveTo(i, 0);
            ctx.lineTo(i + H, H);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(i + H, 0);
            ctx.lineTo(i, H);
            ctx.stroke();
        }
        // Üstten yumuşak altın ışık şeridi
        const sheen = ctx.createLinearGradient(0, 0, W, H * 0.4);
        sheen.addColorStop(0, 'rgba(254, 240, 138, 0.07)');
        sheen.addColorStop(0.45, 'rgba(251, 191, 36, 0.02)');
        sheen.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = sheen;
        ctx.fillRect(0, 0, W, H);
    }
    ctx.restore();
}

function getStaticBaseCanvas(W, H, theme) {
    const key = `${theme.id}:${W}x${H}`;
    if (STATIC_BASE_CANVASES.has(key)) return STATIC_BASE_CANVASES.get(key);
    const base = createCanvas(W, H);
    const bctx = base.getContext('2d');
    const bgGrad = bctx.createLinearGradient(0, 0, W, H);
    bgGrad.addColorStop(0, theme.bgStops[0]);
    bgGrad.addColorStop(0.5, theme.bgStops[1]);
    bgGrad.addColorStop(1, theme.bgStops[2]);
    drawRoundedRect(bctx, 0, 0, W, H, 28);
    bctx.fillStyle = bgGrad;
    bctx.fill();

    bctx.save();
    drawRoundedRect(bctx, 0, 0, W, H, 28);
    bctx.clip();
    drawThemePattern(bctx, W, H, theme.pattern, theme.patternColor);
    bctx.restore();
    STATIC_BASE_CANVASES.set(key, base);
    return base;
}

async function loadCachedImage(url) {
    if (!url) return null;
    const now = Date.now();
    const cached = IMAGE_CACHE.get(url);
    if (cached && cached.expiresAt > now) {
        return cached.img;
    }
    try {
        const img = await Promise.race([
            loadImage(url),
            new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 3500))
        ]);
        if (IMAGE_CACHE.size >= IMAGE_CACHE_MAX) {
            const oldestKey = IMAGE_CACHE.keys().next().value;
            IMAGE_CACHE.delete(oldestKey);
        }
        IMAGE_CACHE.set(url, { img, expiresAt: now + IMAGE_CACHE_TTL_MS });
        return img;
    } catch (e) {
        return null;
    }
}

function drawRoundedRect(ctx, x, y, w, h, r) {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
}

function truncateText(ctx, text, maxWidth) {
    if (!text) return '';
    if (ctx.measureText(text).width <= maxWidth) return text;
    let out = text;
    while (out.length > 0 && ctx.measureText(out + '...').width > maxWidth) {
        out = out.slice(0, -1);
    }
    return out + '...';
}

function drawStatCard(ctx, { x, y, w, h, accent, label, value, subtext, valueSize = 24, cardFill = 'rgba(255, 255, 255, 0.045)', cardStroke = 'rgba(255, 255, 255, 0.09)' }) {
    const padX = w <= 220 ? 15 : 18;
    ctx.save();
    drawRoundedRect(ctx, x, y, w, h, 18);
    ctx.fillStyle = cardFill;
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = cardStroke;
    ctx.stroke();

    // Üst ince parlak vurgu çizgisi
    drawRoundedRect(ctx, x + padX, y, w <= 220 ? 40 : 48, 3.5, 2);
    ctx.fillStyle = accent;
    ctx.shadowColor = accent;
    ctx.shadowBlur = 10;
    ctx.fill();
    ctx.shadowBlur = 0;

    // Küçük başlık
    ctx.font = '600 10.5px Poppins';
    ctx.fillStyle = '#94a3b8';
    ctx.fillText(truncateText(ctx, label, w - padX * 2), x + padX, y + 28);

    // Ana değer
    ctx.font = `700 ${valueSize}px Poppins`;
    ctx.fillStyle = '#f8fafc';
    ctx.fillText(truncateText(ctx, value, w - padX * 2), x + padX, y + 59);

    // Alt açıklama
    if (subtext) {
        ctx.font = '500 11.5px Poppins';
        ctx.fillStyle = '#94a3b8';
        ctx.fillText(truncateText(ctx, subtext, w - padX * 2), x + padX, y + 81);
    }
    ctx.restore();
}

/**
 * Özel tasarım 960x450 PNG profil kartı oluşturur.
 */
async function renderProfileCardPNG(data) {
    const W = 960;
    const H = 450;

    const {
        displayName = 'Üye',
        username = 'kullanici',
        avatarUrl = null,
        bannerUrl = null,
        accentHex = '#38bdf8',
        level = 0,
        title = 'Yeni Üye',
        rankPos = 1,
        totalRanked = 1,
        xp = 0,
        prevXp = 0,
        nextXp = 50000,
        isMaxLevel = false,
        isOptedOut = false,
        papel = 0,
        spentPapel = 0,
        msgCount = 0,
        voiceSeconds = 0,
        totalInvites = 0,
        cekilisWins = 0,
        cekilisPapel = 0,
        cekilisXp = 0,
        kartopuAtilan = 0,
        kartopuIsabet = 0,
        joinedStr = 'Bilinmiyor',
        createdStr = 'Bilinmiyor',
        sicilli = false,
        piyangoBilet = null,
        bio = '',
        badges = [],
        boostBadges = [],
        xpMult = 1,
        guildName = 'MARTIANS',
        activeTab = 'genel',
        themeId = 'classic'
    } = data;

    const theme = getThemeById(themeId);
    const effectiveAccent = theme.id === 'classic' ? accentHex : theme.primaryAccent;
    const ringStart = theme.ringStops[0] || effectiveAccent;
    const ringEnd = theme.ringStops[1] || theme.secondaryAccent;
    const lvStart = theme.lvStops[0] || effectiveAccent;
    const lvEnd = theme.lvStops[1] || theme.secondaryAccent;

    // 0. Rendered PNG önbellek kontrolü (tuval bile oluşturmadan 0.05 ms'de döner!)
    const boostKey = Array.isArray(boostBadges) ? boostBadges.map(b => b.label).join(',') : '';
    const cacheKey = `${theme.id}|${displayName}|${username}|${avatarUrl || ''}|${bannerUrl || ''}|${accentHex}|${level}|${title}|${rankPos}|${totalRanked}|${xp}|${prevXp}|${nextXp}|${isMaxLevel ? 1 : 0}|${isOptedOut ? 1 : 0}|${papel}|${spentPapel}|${msgCount}|${voiceSeconds}|${totalInvites}|${cekilisWins}|${cekilisPapel}|${cekilisXp}|${joinedStr}|${createdStr}|${sicilli ? 1 : 0}|${piyangoBilet || ''}|${bio}|${boostKey}|${xpMult}|${guildName}|${activeTab}`;
    const nowTs = Date.now();
    const cachedPng = PNG_RESULT_CACHE.get(cacheKey);
    if (cachedPng && cachedPng.expiresAt > nowTs) {
        return cachedPng.buffer;
    }

    const canvas = createCanvas(W, H);
    const ctx = canvas.getContext('2d');

    // 1. Önceden çizilmiş tema bazlı statik arka plan + doku (< 1 ms)
    ctx.drawImage(getStaticBaseCanvas(W, H, theme), 0, 0);

    // Kart sınırına kırp
    ctx.save();
    drawRoundedRect(ctx, 0, 0, W, H, 28);
    ctx.clip();

    // 2. Yumuşak tema ortam ışıkları (Ambient Glow Orbs)
    const orb1 = ctx.createRadialGradient(130, 90, 10, 130, 90, 330);
    orb1.addColorStop(0, theme.orb1 || `${accentHex}38`);
    orb1.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = orb1;
    ctx.fillRect(0, 0, W, H);

    const orb2 = ctx.createRadialGradient(840, 380, 10, 840, 380, 350);
    orb2.addColorStop(0, theme.orb2);
    orb2.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = orb2;
    ctx.fillRect(0, 0, W, H);

    // Banner ve Avatar görsellerini paralel + önbellekli yükle
    const [bannerImg, avImg] = await Promise.all([
        bannerUrl ? loadCachedImage(bannerUrl) : Promise.resolve(null),
        avatarUrl ? loadCachedImage(avatarUrl) : Promise.resolve(null)
    ]);

    // 3. Kullanıcının Discord Banner'ı varsa üst şeride zarifçe harmanla
    if (bannerImg) {
        try {
            ctx.save();
            ctx.globalAlpha = 0.26;
            const scale = Math.max(W / bannerImg.width, 190 / bannerImg.height);
            const bw = bannerImg.width * scale;
            const bh = bannerImg.height * scale;
            ctx.drawImage(bannerImg, (W - bw) / 2, 0, bw, bh);
            ctx.restore();

            const fadeGrad = ctx.createLinearGradient(0, 0, 0, 210);
            fadeGrad.addColorStop(0, 'rgba(9, 13, 22, 0.25)');
            fadeGrad.addColorStop(1, theme.bgStops[1]);
            ctx.fillStyle = fadeGrad;
            ctx.fillRect(0, 0, W, 215);
        } catch (e) { }
    }

    // 5. İç Glassmorphism Çerçeve
    drawRoundedRect(ctx, 18, 18, W - 36, H - 36, 24);
    ctx.fillStyle = theme.glassFill;
    ctx.fill();
    ctx.lineWidth = theme.id === 'classic' ? 1.5 : 1.8;
    ctx.strokeStyle = theme.glassStroke;
    ctx.stroke();

    // Özel temalar için üst ince parlak çerçeve çizgisi
    if (theme.id !== 'classic') {
        ctx.save();
        const topBar = ctx.createLinearGradient(60, 18, W - 60, 18);
        topBar.addColorStop(0, 'rgba(0,0,0,0)');
        topBar.addColorStop(0.25, theme.primaryAccent);
        topBar.addColorStop(0.75, theme.secondaryAccent);
        topBar.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.strokeStyle = topBar;
        ctx.lineWidth = 2.2;
        ctx.shadowColor = theme.primaryAccent;
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.moveTo(80, 18.5);
        ctx.lineTo(W - 80, 18.5);
        ctx.stroke();
        ctx.restore();
    }

    // 6. Avatar + Parlayan Gradyan Halka
    const avX = 110;
    const avY = 104;
    const avR = 54;

    ctx.save();
    const ringGrad = ctx.createLinearGradient(avX - avR, avY - avR, avX + avR, avY + avR);
    ringGrad.addColorStop(0, ringStart);
    ringGrad.addColorStop(1, ringEnd);
    ctx.beginPath();
    ctx.arc(avX, avY, avR + 5, 0, Math.PI * 2);
    ctx.strokeStyle = ringGrad;
    ctx.lineWidth = 4.5;
    ctx.shadowColor = ringStart;
    ctx.shadowBlur = 18;
    ctx.stroke();
    ctx.restore();

    // Avatar görseli
    ctx.save();
    ctx.beginPath();
    ctx.arc(avX, avY, avR, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();
    let avatarLoaded = false;
    if (avImg) {
        try {
            ctx.drawImage(avImg, avX - avR, avY - avR, avR * 2, avR * 2);
            avatarLoaded = true;
        } catch (e) { }
    }
    if (!avatarLoaded) {
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(avX - avR, avY - avR, avR * 2, avR * 2);
        ctx.font = '700 42px Poppins';
        ctx.fillStyle = '#f8fafc';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText((displayName[0] || '?').toUpperCase(), avX, avY + 2);
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';
    }
    ctx.restore();

    // Avatar altındaki Seviye Rozeti (LV. X)
    const lvText = `LV. ${level}`;
    ctx.font = '700 12px Poppins';
    const lvW = Math.max(56, ctx.measureText(lvText).width + 20);
    const lvX = avX - lvW / 2;
    const lvY = avY + avR - 12;
    drawRoundedRect(ctx, lvX, lvY, lvW, 24, 12);
    const lvGrad = ctx.createLinearGradient(lvX, lvY, lvX + lvW, lvY);
    lvGrad.addColorStop(0, lvStart);
    lvGrad.addColorStop(1, lvEnd);
    ctx.fillStyle = lvGrad;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = theme.bgStops[0];
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.fillText(lvText, avX, lvY + 16);
    ctx.textAlign = 'left';

    // 7. İsim, Kullanıcı Adı ve Biyografi (Rozetsiz temiz hizalama)
    const infoX = 192;
    const maxNameWidth = 540;
    ctx.font = '700 32px Poppins';
    ctx.fillStyle = '#f8fafc';
    ctx.fillText(truncateText(ctx, displayName, maxNameWidth), infoX, 88);

    ctx.font = '500 15px Poppins';
    ctx.fillStyle = '#94a3b8';
    const handleText = `@${username}`;
    ctx.fillText(handleText, infoX, 114);

    // Aktif 2x Rol Bonus Rozetleri (Sadece kullanıcıda aktif boost rolü varsa görünür)
    if (Array.isArray(boostBadges) && boostBadges.length > 0) {
        const handleWidth = ctx.measureText(handleText).width;
        let pillX = infoX + handleWidth + 14;
        const pillY = 97;
        const pillH = 22;
        const maxPillRight = 746;

        for (const badge of boostBadges) {
            const label = String(badge.label || '').toUpperCase();
            const color = badge.color || '#38bdf8';
            const isStamp = badge.kind === 'community';
            if (!label) continue;

            ctx.font = '700 10.5px Poppins';
            const textW = ctx.measureText(label).width;
            const pillW = textW + (isStamp ? 28 : 26); // sol parlayan nokta/elmas + padding
            if (pillX + pillW > maxPillRight) break;

            ctx.save();
            drawRoundedRect(ctx, pillX, pillY, pillW, pillH, 11);
            if (isStamp) {
                const stampGrad = ctx.createLinearGradient(pillX, pillY, pillX + pillW, pillY);
                stampGrad.addColorStop(0, 'rgba(34, 211, 238, 0.28)');
                stampGrad.addColorStop(1, 'rgba(99, 102, 241, 0.28)');
                ctx.fillStyle = stampGrad;
            } else {
                ctx.fillStyle = `${color}22`;
            }
            ctx.fill();
            ctx.lineWidth = isStamp ? 1.4 : 1.2;
            ctx.strokeStyle = isStamp ? '#38bdf8' : `${color}99`;
            ctx.shadowColor = color;
            ctx.shadowBlur = isStamp ? 12 : 10;
            ctx.stroke();
            ctx.shadowBlur = 0;

            if (isStamp) {
                // Elmas damga ikonu (COMMUNITY)
                const dx = pillX + 11;
                const dy = pillY + pillH / 2;
                ctx.beginPath();
                ctx.moveTo(dx, dy - 4.2);
                ctx.lineTo(dx + 4.2, dy);
                ctx.lineTo(dx, dy + 4.2);
                ctx.lineTo(dx - 4.2, dy);
                ctx.closePath();
                ctx.fillStyle = '#7dd3fc';
                ctx.fill();
            } else {
                // Parlayan durum noktası
                ctx.beginPath();
                ctx.arc(pillX + 10, pillY + pillH / 2, 3.2, 0, Math.PI * 2);
                ctx.fillStyle = color;
                ctx.fill();
            }

            // Rozet yazısı
            ctx.fillStyle = '#f8fafc';
            ctx.textAlign = 'left';
            ctx.textBaseline = 'middle';
            ctx.fillText(label, pillX + (isStamp ? 20 : 18), pillY + pillH / 2 + 0.5);
            ctx.restore();

            pillX += pillW + 8;
        }
    }

    // Biyografi satırı
    if (bio) {
        ctx.font = '500 14px Poppins';
        ctx.fillStyle = '#cbd5e1';
        ctx.fillText(truncateText(ctx, `"${bio}"`, 545), infoX, 146);
    } else {
        ctx.font = '500 13.5px Poppins';
        ctx.fillStyle = '#64748b';
        ctx.fillText(`${guildName} Topluluk Üyesi`, infoX, 146);
    }

    // 8. Sağ Üst Sıralama Kutusu (Rank Pill)
    const rankBoxX = 762;
    const rankBoxY = 44;
    const rankBoxW = 152;
    const rankBoxH = 74;
    drawRoundedRect(ctx, rankBoxX, rankBoxY, rankBoxW, rankBoxH, 18);
    ctx.fillStyle = theme.cardFill;
    ctx.fill();
    ctx.lineWidth = 1.2;
    const rankColor = isOptedOut ? '#ef4444' : (rankPos === 1 ? '#facc15' : (rankPos === 2 ? '#e2e8f0' : (rankPos === 3 ? '#fb923c' : effectiveAccent)));
    ctx.strokeStyle = `${rankColor}66`;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.font = '600 10.5px Poppins';
    ctx.fillStyle = '#94a3b8';
    ctx.fillText('SUNUCU SIRASI', rankBoxX + rankBoxW / 2, rankBoxY + 23);

    ctx.font = '700 28px Poppins';
    ctx.fillStyle = rankColor;
    ctx.shadowColor = rankColor;
    ctx.shadowBlur = 12;
    ctx.fillText(isOptedOut ? 'KAPALI' : `#${rankPos}`, rankBoxX + rankBoxW / 2, rankBoxY + 56);
    ctx.shadowBlur = 0;

    // Sekme etiketi (Rank kutusunun hemen altında)
    const tabLabel = activeTab === 'genel' ? 'GENEL BAKIŞ' : (activeTab === 'istatistik' ? 'İSTATİSTİKLER' : 'ÇEKİLİŞ & ÖDÜL');
    drawRoundedRect(ctx, rankBoxX, 128, rankBoxW, 24, 12);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
    ctx.fill();
    ctx.font = '600 10.5px Poppins';
    ctx.fillStyle = '#94a3b8';
    ctx.fillText(tabLabel, rankBoxX + rankBoxW / 2, 144);
    ctx.textAlign = 'left';

    const formatVoiceShort = (secs) => {
        const s = Math.max(0, Math.floor(Number(secs) || 0));
        if (s === 0) return '0 dk';
        if (s < 60) return '< 1 dk';
        const totalMins = Math.floor(s / 60);
        const h = Math.floor(totalMins / 60);
        const m = totalMins % 60;
        if (h > 0 && m > 0) return `${h.toLocaleString('tr-TR')} sa ${m} dk`;
        if (h > 0) return `${h.toLocaleString('tr-TR')} sa`;
        return `${m} dk`;
    };
    const voiceStr = formatVoiceShort(voiceSeconds);

    // 9. Sekmeye Göre Ana İçerik Alanı (y = 186 .. 408)
    const cardStyleOpts = { cardFill: theme.cardFill, cardStroke: theme.cardStroke };
    if (activeTab === 'genel') {
        // 4'lü eşit genişlikli cam istatistik kartı (4 x 206px + 3 x 16px = 872px)
        drawStatCard(ctx, {
            x: 44, y: 186, w: 206, h: 96,
            accent: theme.statAccents[0] || '#facc15',
            label: 'PAPEL CÜZDANI',
            value: `${papel.toLocaleString('tr-TR')} Papel`,
            subtext: `Harcanan: ${spentPapel.toLocaleString('tr-TR')}`,
            valueSize: 21,
            ...cardStyleOpts
        });
        drawStatCard(ctx, {
            x: 266, y: 186, w: 206, h: 96,
            accent: theme.statAccents[1] || effectiveAccent,
            label: 'RÜTBE & UNVAN',
            value: title,
            subtext: `Seviye ${level} • ${totalRanked} üye`,
            valueSize: 21,
            ...cardStyleOpts
        });
        drawStatCard(ctx, {
            x: 488, y: 186, w: 206, h: 96,
            accent: theme.statAccents[2] || '#a855f7',
            label: 'TOPLAM MESAJ',
            value: `${msgCount.toLocaleString('tr-TR')} Mesaj`,
            subtext: 'Sohbet aktifliği',
            valueSize: 21,
            ...cardStyleOpts
        });
        drawStatCard(ctx, {
            x: 710, y: 186, w: 206, h: 96,
            accent: theme.statAccents[3] || '#06b6d4',
            label: 'TOPLAM SES',
            value: voiceStr,
            subtext: 'Ses odası süresi',
            valueSize: 21,
            ...cardStyleOpts
        });

        // Alt Tam Genişlik Parlayan XP İlerleme Çubuğu Paneli
        const px = 44;
        const py = 300;
        const pw = 872;
        const ph = 98;
        drawRoundedRect(ctx, px, py, pw, ph, 18);
        ctx.fillStyle = theme.cardFill;
        ctx.fill();
        ctx.lineWidth = 1;
        ctx.strokeStyle = theme.cardStroke;
        ctx.stroke();

        let ratio = 1;
        let pct = 100;
        let xpRightText = 'MAKSİMUM SEVİYE';
        let xpLeftVal = `${xp.toLocaleString('tr-TR')} XP`;

        if (isOptedOut) {
            ratio = 0;
            pct = 0;
            xpRightText = 'SEVIYE SİSTEMİ DONDURULDU';
        } else if (!isMaxLevel && nextXp > prevXp) {
            const curIn = Math.max(0, xp - prevXp);
            const reqIn = nextXp - prevXp;
            ratio = Math.max(0, Math.min(1, curIn / reqIn));
            pct = Math.min(100, Math.floor(ratio * 100));
            const rem = Math.max(0, nextXp - xp).toLocaleString('tr-TR');
            xpLeftVal = `${xp.toLocaleString('tr-TR')} / ${nextXp.toLocaleString('tr-TR')} XP`;
            xpRightText = `%${pct}  •  ${rem} XP kaldı`;
        }

        ctx.font = '600 11px Poppins';
        ctx.fillStyle = '#94a3b8';
        ctx.fillText('SEVİYE İLERLEMESİ', px + 22, py + 26);

        ctx.font = '700 16px Poppins';
        ctx.fillStyle = '#f8fafc';
        ctx.fillText(xpLeftVal, px + 22, py + 48);

        ctx.textAlign = 'right';
        ctx.font = '700 14px Poppins';
        ctx.fillStyle = isOptedOut ? '#ef4444' : theme.xpRightColor;
        ctx.fillText(xpRightText, px + pw - 22, py + 47);
        ctx.textAlign = 'left';

        // Progress Track
        const barX = px + 22;
        const barY = py + 62;
        const barW = pw - 44;
        const barH = 18;
        drawRoundedRect(ctx, barX, barY, barW, barH, 9);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
        ctx.fill();

        if (ratio > 0) {
            const fillW = Math.max(barH, Math.round(barW * ratio));
            ctx.save();
            drawRoundedRect(ctx, barX, barY, fillW, barH, 9);
            const barGrad = ctx.createLinearGradient(barX, barY, barX + barW, barY);
            barGrad.addColorStop(0, theme.barStops[0]);
            barGrad.addColorStop(0.55, theme.barStops[1]);
            barGrad.addColorStop(1, theme.barStops[2]);
            ctx.fillStyle = barGrad;
            ctx.shadowColor = theme.barGlow;
            ctx.shadowBlur = 14;
            ctx.fill();
            ctx.restore();
        }
    } else if (activeTab === 'istatistik') {
        drawStatCard(ctx, {
            x: 44, y: 186, w: 424, h: 96,
            accent: theme.statAccents[0] || '#38bdf8',
            label: 'MESAJ & DAVET',
            value: `${msgCount.toLocaleString('tr-TR')} Mesaj`,
            subtext: `Sunucuya kazandırılan toplam davet: ${totalInvites.toLocaleString('tr-TR')} üye`,
            ...cardStyleOpts
        });
        drawStatCard(ctx, {
            x: 492, y: 186, w: 424, h: 96,
            accent: theme.statAccents[3] || '#06b6d4',
            label: 'TOPLAM SES SÜRESİ',
            value: voiceStr,
            subtext: 'Ses kanallarında geçirilen toplam aktif süre',
            ...cardStyleOpts
        });
        // Sonraki seviye tahmini (eski Kartopu kutusunun yerine)
        const activeXpMult = Math.max(1, Number(xpMult) || 1);
        const remXpForNext = Math.max(0, nextXp - xp);
        let estLabel = activeXpMult > 1 ? 'SONRAKİ SEVİYE TAHMİNİ (2X XP)' : 'SONRAKİ SEVİYE TAHMİNİ';
        let estVal = 'Zirvedesin!';
        let estSub = 'Maksimum seviyeye ulaşıldı';

        if (isOptedOut) {
            estLabel = 'SONRAKİ SEVİYE TAHMİNİ';
            estVal = 'XP Kapalı';
            estSub = 'Tahmin için XP sistemini aç';
        } else if (!isMaxLevel && remXpForNext > 0) {
            const estMsgs = Math.max(1, Math.ceil(remXpForNext / (8.5 * activeXpMult)));
            const estVoiceMins = Math.max(1, Math.ceil((remXpForNext / (600 * activeXpMult)) * 60));
            const estVoiceStr = estVoiceMins >= 60
                ? `${Math.round(estVoiceMins / 60).toLocaleString('tr-TR')} sa`
                : `${estVoiceMins} dk`;
            estVal = `~${estMsgs.toLocaleString('tr-TR')} Mesaj  •  ~${estVoiceStr} Ses`;
            estSub = activeXpMult > 1
                ? 'Aktif 2x XP bonusuyla bir sonraki seviye tahmini'
                : 'Bir sonraki seviye için ortalama mesaj veya ses süresi';
        }

        drawStatCard(ctx, {
            x: 44, y: 300, w: 424, h: 96,
            accent: theme.statAccents[2] || '#a855f7',
            label: estLabel,
            value: estVal,
            subtext: estSub,
            valueSize: 21,
            ...cardStyleOpts
        });
        drawStatCard(ctx, {
            x: 492, y: 300, w: 424, h: 96,
            accent: sicilli ? '#ef4444' : '#10b981',
            label: 'ÜYELİK & SİCİL DURUMU',
            value: sicilli ? 'Sicilli' : 'Temiz Sicil',
            subtext: `Katılım: ${joinedStr}  •  Hesap: ${createdStr}`,
            ...cardStyleOpts
        });
    } else if (activeTab === 'cekilis') {
        drawStatCard(ctx, {
            x: 44, y: 186, w: 274, h: 102,
            accent: theme.statAccents[0] || '#facc15',
            label: 'ÇEKİLİŞ GALİBİYETİ',
            value: `${cekilisWins.toLocaleString('tr-TR')} Çekiliş`,
            subtext: 'Toplam kazanılan çekiliş',
            ...cardStyleOpts
        });
        drawStatCard(ctx, {
            x: 343, y: 186, w: 274, h: 102,
            accent: '#10b981',
            label: 'ÇEKİLİŞ PAPELİ',
            value: `${cekilisPapel.toLocaleString('tr-TR')} Papel`,
            subtext: 'Çekilişlerden kazanılan Papel',
            ...cardStyleOpts
        });
        drawStatCard(ctx, {
            x: 642, y: 186, w: 274, h: 102,
            accent: theme.statAccents[1] || '#38bdf8',
            label: 'ÇEKİLİŞ XP',
            value: `${cekilisXp.toLocaleString('tr-TR')} XP`,
            subtext: 'Çekilişlerden kazanılan XP',
            ...cardStyleOpts
        });

        // 2027 Piyango Kartı
        const bx2 = 44;
        const by2 = 306;
        const bw2 = 872;
        const bh2 = 90;
        drawRoundedRect(ctx, bx2, by2, bw2, bh2, 18);
        ctx.fillStyle = piyangoBilet ? 'rgba(16, 185, 129, 0.09)' : 'rgba(255, 255, 255, 0.045)';
        ctx.fill();
        ctx.lineWidth = 1.2;
        ctx.strokeStyle = piyangoBilet ? 'rgba(16, 185, 129, 0.45)' : 'rgba(255, 255, 255, 0.09)';
        ctx.stroke();

        ctx.font = '600 11.5px Poppins';
        ctx.fillStyle = '#94a3b8';
        ctx.fillText('2027 YILBAŞI MİLLİ PİYANGOSU', bx2 + 24, by2 + 32);

        ctx.font = '700 22px Poppins';
        ctx.fillStyle = piyangoBilet ? '#34d399' : '#cbd5e1';
        ctx.fillText(
            piyangoBilet ? `Şanslı Biletin Hazır: #${piyangoBilet}` : 'Henüz Bilet Alınmadı',
            bx2 + 24,
            by2 + 64
        );

        ctx.textAlign = 'right';
        ctx.font = '500 13px Poppins';
        ctx.fillStyle = '#94a3b8';
        ctx.fillText(
            piyangoBilet ? 'Büyük Havuz: 500.000+ Papel' : '/piyango islem:al ile 100 Papel',
            bx2 + bw2 - 24,
            by2 + 62
        );
        ctx.textAlign = 'left';
    }

    // Alt sağ marka + tema imzası
    ctx.textAlign = 'right';
    ctx.font = '600 10px Poppins';
    ctx.fillStyle = theme.id === 'classic' ? 'rgba(148, 163, 184, 0.45)' : `${theme.primaryAccent}99`;
    const footerTag = theme.id === 'classic'
        ? `${guildName.toUpperCase()}  •  MEMUR HÜSNÜ`
        : `${guildName.toUpperCase()}  •  ${theme.shortName} TEMA`;
    ctx.fillText(footerTag, W - 36, H - 27);
    ctx.textAlign = 'left';

    ctx.restore();
    const outBuffer = canvas.toBuffer('image/png');
    if (PNG_RESULT_CACHE.size >= PNG_RESULT_MAX) {
        const oldestKey = PNG_RESULT_CACHE.keys().next().value;
        PNG_RESULT_CACHE.delete(oldestKey);
    }
    PNG_RESULT_CACHE.set(cacheKey, { buffer: outBuffer, expiresAt: Date.now() + PNG_RESULT_TTL_MS });
    return outBuffer;
}

// Tema kataloğu önizleme PNG önbelleği (sunucu ömrü boyunca tek kez çizilir, <0.1ms!)
let THEME_CATALOG_PNG_CACHE = null;

function renderThemeCatalogPNG(themes = PROFILE_THEMES) {
    if (THEME_CATALOG_PNG_CACHE) return THEME_CATALOG_PNG_CACHE;

    const W = 960;
    const H = 540;
    const canvas = createCanvas(W, H);
    const ctx = canvas.getContext('2d');

    // Dış koyu zemin
    const outerBg = ctx.createLinearGradient(0, 0, W, H);
    outerBg.addColorStop(0, '#070a12');
    outerBg.addColorStop(1, '#0e1424');
    drawRoundedRect(ctx, 0, 0, W, H, 22);
    ctx.fillStyle = outerBg;
    ctx.fill();

    // Üst başlık
    ctx.font = '700 22px Poppins';
    ctx.fillStyle = '#f8fafc';
    ctx.fillText('PROFİL KARTI TEMA KATALOĞU', 32, 44);
    ctx.font = '500 12.5px Poppins';
    ctx.fillStyle = '#94a3b8';
    ctx.fillText('Tüm temalar kalıcıdır — satın aldıktan sonra dilediğin zaman ücretsiz değiştirebilirsin', 32, 66);

    // 3 sütun x 2 satır mini tema kartları
    const cols = 3;
    const padX = 28;
    const gapX = 18;
    const gapY = 18;
    const startY = 86;
    const cardW = Math.floor((W - padX * 2 - gapX * (cols - 1)) / cols); // 289
    const cardH = 204;

    themes.slice(0, 6).forEach((t, i) => {
        const col = i % cols;
        const row = Math.floor(i / cols);
        const x = padX + col * (cardW + gapX);
        const y = startY + row * (cardH + gapY);

        ctx.save();
        drawRoundedRect(ctx, x, y, cardW, cardH, 16);
        ctx.clip();

        // Tema arka plan gradyanı
        const bg = ctx.createLinearGradient(x, y, x + cardW, y + cardH);
        bg.addColorStop(0, t.bgStops[0]);
        bg.addColorStop(0.5, t.bgStops[1]);
        bg.addColorStop(1, t.bgStops[2]);
        ctx.fillStyle = bg;
        ctx.fillRect(x, y, cardW, cardH);

        // Tema dokusu
        ctx.save();
        ctx.translate(x, y);
        drawThemePattern(ctx, cardW, cardH, t.pattern, t.patternColor);
        ctx.restore();

        // Mini ortam ışıkları
        const o1 = ctx.createRadialGradient(x + 48, y + 40, 4, x + 48, y + 40, 115);
        o1.addColorStop(0, t.orb1 || `${t.primaryAccent}44`);
        o1.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = o1;
        ctx.fillRect(x, y, cardW, cardH);

        const o2 = ctx.createRadialGradient(x + cardW - 32, y + cardH - 28, 4, x + cardW - 32, y + cardH - 28, 120);
        o2.addColorStop(0, t.orb2);
        o2.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = o2;
        ctx.fillRect(x, y, cardW, cardH);

        // İç cam çerçeve
        drawRoundedRect(ctx, x + 10, y + 10, cardW - 20, cardH - 20, 12);
        ctx.fillStyle = t.glassFill;
        ctx.fill();
        ctx.lineWidth = 1.4;
        ctx.strokeStyle = t.glassStroke;
        ctx.stroke();

        // Üst parlak vurgu çizgisi
        if (t.id !== 'classic') {
            const topLine = ctx.createLinearGradient(x + 28, y + 10, x + cardW - 28, y + 10);
            topLine.addColorStop(0, 'rgba(0,0,0,0)');
            topLine.addColorStop(0.5, t.primaryAccent);
            topLine.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.strokeStyle = topLine;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(x + 30, y + 10.5);
            ctx.lineTo(x + cardW - 30, y + 10.5);
            ctx.stroke();
        }

        // Mini avatar halkası
        const ax = x + 44;
        const ay = y + 46;
        const ar = 18;
        const rGrad = ctx.createLinearGradient(ax - ar, ay - ar, ax + ar, ay + ar);
        rGrad.addColorStop(0, t.ringStops[0] || t.primaryAccent);
        rGrad.addColorStop(1, t.ringStops[1] || t.secondaryAccent);
        ctx.beginPath();
        ctx.arc(ax, ay, ar + 2.5, 0, Math.PI * 2);
        ctx.strokeStyle = rGrad;
        ctx.lineWidth = 2.6;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(ax, ay, ar - 1, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255,255,255,0.08)';
        ctx.fill();
        ctx.font = '700 13px Poppins';
        ctx.fillStyle = '#f8fafc';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('M', ax, ay + 0.5);
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';

        // Tema adı & alt açıklama
        ctx.font = '700 14.5px Poppins';
        ctx.fillStyle = '#f8fafc';
        ctx.fillText(truncateText(ctx, t.name, cardW - 92), x + 74, y + 44);

        ctx.font = '500 10.5px Poppins';
        ctx.fillStyle = '#94a3b8';
        ctx.fillText(truncateText(ctx, t.tagline, cardW - 92), x + 74, y + 61);

        // Mini 4 kutucuk (kart stilini birebir yansıtır)
        const boxY = y + 80;
        const boxGap = 6;
        const boxW = Math.floor((cardW - 44 - boxGap * 3) / 4);
        for (let b = 0; b < 4; b++) {
            const bx = x + 22 + b * (boxW + boxGap);
            drawRoundedRect(ctx, bx, boxY, boxW, 34, 7);
            ctx.fillStyle = t.cardFill;
            ctx.fill();
            ctx.lineWidth = 1;
            ctx.strokeStyle = t.cardStroke;
            ctx.stroke();

            drawRoundedRect(ctx, bx + 6, boxY, 16, 2.5, 1.5);
            ctx.fillStyle = t.statAccents[b] || t.primaryAccent;
            ctx.fill();

            drawRoundedRect(ctx, bx + 7, boxY + 12, boxW - 14, 5, 2.5);
            ctx.fillStyle = 'rgba(248, 250, 252, 0.45)';
            ctx.fill();
            drawRoundedRect(ctx, bx + 7, boxY + 21, Math.floor((boxW - 14) * 0.65), 4, 2);
            ctx.fillStyle = 'rgba(148, 163, 184, 0.35)';
            ctx.fill();
        }

        // Mini XP ilerleme çubuğu
        const barX = x + 22;
        const barY = y + 126;
        const barW = cardW - 44;
        drawRoundedRect(ctx, barX, barY, barW, 10, 5);
        ctx.fillStyle = 'rgba(255,255,255,0.09)';
        ctx.fill();

        const fillW = Math.round(barW * 0.72);
        const bGrad = ctx.createLinearGradient(barX, barY, barX + barW, barY);
        bGrad.addColorStop(0, t.barStops[0]);
        bGrad.addColorStop(0.55, t.barStops[1]);
        bGrad.addColorStop(1, t.barStops[2]);
        drawRoundedRect(ctx, barX, barY, fillW, 10, 5);
        ctx.fillStyle = bGrad;
        ctx.fill();

        // Alt satır: Kısa kod (+ Community etiketi) + Fiyat Hapı
        ctx.font = '700 10px Poppins';
        ctx.fillStyle = `${t.primaryAccent}dd`;
        ctx.fillText(t.communityOnly ? `${t.shortName} • COMMUNITY` : t.shortName, x + 22, y + 170);

        const priceLabel = t.price === 0 ? 'ÜCRETSİZ' : `${t.price.toLocaleString('tr-TR')} PAPEL`;
        ctx.font = '700 11px Poppins';
        const pillW = ctx.measureText(priceLabel).width + 22;
        const pillX = x + cardW - 22 - pillW;
        const pillY = y + 153;
        drawRoundedRect(ctx, pillX, pillY, pillW, 24, 12);
        ctx.fillStyle = t.price === 0 ? 'rgba(16, 185, 129, 0.18)' : `${t.primaryAccent}28`;
        ctx.fill();
        ctx.lineWidth = 1.1;
        ctx.strokeStyle = t.price === 0 ? 'rgba(52, 211, 153, 0.65)' : `${t.primaryAccent}99`;
        ctx.stroke();

        ctx.fillStyle = '#f8fafc';
        ctx.textAlign = 'center';
        ctx.fillText(priceLabel, pillX + pillW / 2, pillY + 16);
        ctx.textAlign = 'left';

        ctx.restore();

        // Kart dış çerçeve çizgisi
        drawRoundedRect(ctx, x, y, cardW, cardH, 16);
        ctx.lineWidth = 1.2;
        ctx.strokeStyle = t.glassStroke;
        ctx.stroke();
    });

    THEME_CATALOG_PNG_CACHE = canvas.toBuffer('image/png');
    return THEME_CATALOG_PNG_CACHE;
}

module.exports = { renderProfileCardPNG, renderThemeCatalogPNG };
