const path = require('path');
const { createCanvas, loadImage, GlobalFonts } = require('@napi-rs/canvas');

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

// Statik arka plan şablonu (obsidian gradyan + nokta ızgarası tek sefer çizilip bellekte tutulur)
let STATIC_BASE_CANVAS = null;
function getStaticBaseCanvas(W, H) {
    if (STATIC_BASE_CANVAS) return STATIC_BASE_CANVAS;
    const base = createCanvas(W, H);
    const bctx = base.getContext('2d');
    const bgGrad = bctx.createLinearGradient(0, 0, W, H);
    bgGrad.addColorStop(0, '#090d16');
    bgGrad.addColorStop(0.5, '#11182a');
    bgGrad.addColorStop(1, '#0a0f1c');
    drawRoundedRect(bctx, 0, 0, W, H, 28);
    bctx.fillStyle = bgGrad;
    bctx.fill();

    bctx.save();
    drawRoundedRect(bctx, 0, 0, W, H, 28);
    bctx.clip();
    bctx.fillStyle = 'rgba(255, 255, 255, 0.035)';
    for (let gx = 28; gx < W; gx += 28) {
        for (let gy = 28; gy < H; gy += 28) {
            bctx.fillRect(gx, gy, 2, 2);
        }
    }
    bctx.restore();
    STATIC_BASE_CANVAS = base;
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

function drawStatCard(ctx, { x, y, w, h, accent, label, value, subtext, valueSize = 24 }) {
    const padX = w <= 220 ? 15 : 18;
    ctx.save();
    drawRoundedRect(ctx, x, y, w, h, 18);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.045)';
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.09)';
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
        title = 'Gezgin',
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
        activeTab = 'genel'
    } = data;

    // 0. Rendered PNG önbellek kontrolü (tuval bile oluşturmadan 0.05 ms'de döner!)
    const boostKey = Array.isArray(boostBadges) ? boostBadges.map(b => b.label).join(',') : '';
    const cacheKey = `${displayName}|${username}|${avatarUrl || ''}|${bannerUrl || ''}|${accentHex}|${level}|${title}|${rankPos}|${totalRanked}|${xp}|${prevXp}|${nextXp}|${isMaxLevel ? 1 : 0}|${isOptedOut ? 1 : 0}|${papel}|${spentPapel}|${msgCount}|${voiceSeconds}|${totalInvites}|${cekilisWins}|${cekilisPapel}|${cekilisXp}|${joinedStr}|${createdStr}|${sicilli ? 1 : 0}|${piyangoBilet || ''}|${bio}|${boostKey}|${xpMult}|${guildName}|${activeTab}`;
    const nowTs = Date.now();
    const cachedPng = PNG_RESULT_CACHE.get(cacheKey);
    if (cachedPng && cachedPng.expiresAt > nowTs) {
        return cachedPng.buffer;
    }

    const canvas = createCanvas(W, H);
    const ctx = canvas.getContext('2d');

    // 1. Önceden çizilmiş statik arka plan + nokta ızgarasını tek seferde bas (< 1 ms)
    ctx.drawImage(getStaticBaseCanvas(W, H), 0, 0);

    // Kart sınırına kırp
    ctx.save();
    drawRoundedRect(ctx, 0, 0, W, H, 28);
    ctx.clip();

    // 2. Yumuşak neon ortam ışıkları (Ambient Glow Orbs)
    const orb1 = ctx.createRadialGradient(130, 90, 10, 130, 90, 320);
    orb1.addColorStop(0, `${accentHex}38`);
    orb1.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = orb1;
    ctx.fillRect(0, 0, W, H);

    const orb2 = ctx.createRadialGradient(840, 380, 10, 840, 380, 340);
    orb2.addColorStop(0, 'rgba(139, 92, 246, 0.24)');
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
            ctx.globalAlpha = 0.28;
            const scale = Math.max(W / bannerImg.width, 190 / bannerImg.height);
            const bw = bannerImg.width * scale;
            const bh = bannerImg.height * scale;
            ctx.drawImage(bannerImg, (W - bw) / 2, 0, bw, bh);
            ctx.restore();

            const fadeGrad = ctx.createLinearGradient(0, 0, 0, 210);
            fadeGrad.addColorStop(0, 'rgba(9, 13, 22, 0.25)');
            fadeGrad.addColorStop(1, 'rgba(11, 16, 29, 1)');
            ctx.fillStyle = fadeGrad;
            ctx.fillRect(0, 0, W, 215);
        } catch (e) { }
    }

    // 5. İç Glassmorphism Çerçeve
    drawRoundedRect(ctx, 18, 18, W - 36, H - 36, 24);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.58)';
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.10)';
    ctx.stroke();

    // 6. Avatar + Parlayan Gradyan Halka
    const avX = 110;
    const avY = 104;
    const avR = 54;

    ctx.save();
    const ringGrad = ctx.createLinearGradient(avX - avR, avY - avR, avX + avR, avY + avR);
    ringGrad.addColorStop(0, accentHex);
    ringGrad.addColorStop(1, '#a855f7');
    ctx.beginPath();
    ctx.arc(avX, avY, avR + 5, 0, Math.PI * 2);
    ctx.strokeStyle = ringGrad;
    ctx.lineWidth = 4.5;
    ctx.shadowColor = accentHex;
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
    lvGrad.addColorStop(0, accentHex);
    lvGrad.addColorStop(1, '#8b5cf6');
    ctx.fillStyle = lvGrad;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#0f172a';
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
            if (!label) continue;

            ctx.font = '700 10.5px Poppins';
            const textW = ctx.measureText(label).width;
            const pillW = textW + 26; // sol parlayan nokta + padding
            if (pillX + pillW > maxPillRight) break;

            ctx.save();
            drawRoundedRect(ctx, pillX, pillY, pillW, pillH, 11);
            ctx.fillStyle = `${color}22`;
            ctx.fill();
            ctx.lineWidth = 1.2;
            ctx.strokeStyle = `${color}99`;
            ctx.shadowColor = color;
            ctx.shadowBlur = 10;
            ctx.stroke();
            ctx.shadowBlur = 0;

            // Parlayan durum noktası
            ctx.beginPath();
            ctx.arc(pillX + 10, pillY + pillH / 2, 3.2, 0, Math.PI * 2);
            ctx.fillStyle = color;
            ctx.fill();

            // Rozet yazısı
            ctx.fillStyle = '#f8fafc';
            ctx.textAlign = 'left';
            ctx.textBaseline = 'middle';
            ctx.fillText(label, pillX + 18, pillY + pillH / 2 + 0.5);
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
    ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
    ctx.fill();
    ctx.lineWidth = 1.2;
    const rankColor = isOptedOut ? '#ef4444' : (rankPos === 1 ? '#facc15' : (rankPos === 2 ? '#e2e8f0' : (rankPos === 3 ? '#fb923c' : accentHex)));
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
    if (activeTab === 'genel') {
        // 4'lü eşit genişlikli cam istatistik kartı (4 x 206px + 3 x 16px = 872px)
        drawStatCard(ctx, {
            x: 44, y: 186, w: 206, h: 96,
            accent: '#facc15',
            label: 'PAPEL CÜZDANI',
            value: `${papel.toLocaleString('tr-TR')} Papel`,
            subtext: `Harcanan: ${spentPapel.toLocaleString('tr-TR')}`,
            valueSize: 21
        });
        drawStatCard(ctx, {
            x: 266, y: 186, w: 206, h: 96,
            accent: accentHex,
            label: 'RÜTBE & UNVAN',
            value: title,
            subtext: `Seviye ${level} • ${totalRanked} üye`,
            valueSize: 21
        });
        drawStatCard(ctx, {
            x: 488, y: 186, w: 206, h: 96,
            accent: '#a855f7',
            label: 'TOPLAM MESAJ',
            value: `${msgCount.toLocaleString('tr-TR')} Mesaj`,
            subtext: 'Sohbet aktifliği',
            valueSize: 21
        });
        drawStatCard(ctx, {
            x: 710, y: 186, w: 206, h: 96,
            accent: '#06b6d4',
            label: 'TOPLAM SES',
            value: voiceStr,
            subtext: 'Ses odası süresi',
            valueSize: 21
        });

        // Alt Tam Genişlik Parlayan XP İlerleme Çubuğu Paneli
        const px = 44;
        const py = 300;
        const pw = 872;
        const ph = 98;
        drawRoundedRect(ctx, px, py, pw, ph, 18);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.045)';
        ctx.fill();
        ctx.lineWidth = 1;
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.09)';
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
        ctx.fillStyle = isOptedOut ? '#ef4444' : '#38bdf8';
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
            barGrad.addColorStop(0, '#06b6d4');
            barGrad.addColorStop(0.55, '#6366f1');
            barGrad.addColorStop(1, '#a855f7');
            ctx.fillStyle = barGrad;
            ctx.shadowColor = '#38bdf8';
            ctx.shadowBlur = 14;
            ctx.fill();
            ctx.restore();
        }
    } else if (activeTab === 'istatistik') {
        drawStatCard(ctx, {
            x: 44, y: 186, w: 424, h: 96,
            accent: '#38bdf8',
            label: 'MESAJ & DAVET',
            value: `${msgCount.toLocaleString('tr-TR')} Mesaj`,
            subtext: `Sunucuya kazandırılan toplam davet: ${totalInvites.toLocaleString('tr-TR')} üye`
        });
        drawStatCard(ctx, {
            x: 492, y: 186, w: 424, h: 96,
            accent: '#06b6d4',
            label: 'TOPLAM SES SÜRESİ',
            value: voiceStr,
            subtext: 'Ses kanallarında geçirilen toplam aktif süre'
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
            accent: '#a855f7',
            label: estLabel,
            value: estVal,
            subtext: estSub,
            valueSize: 21
        });
        drawStatCard(ctx, {
            x: 492, y: 300, w: 424, h: 96,
            accent: sicilli ? '#ef4444' : '#10b981',
            label: 'ÜYELİK & SİCİL DURUMU',
            value: sicilli ? 'Sicilli' : 'Temiz Sicil',
            subtext: `Katılım: ${joinedStr}  •  Hesap: ${createdStr}`
        });
    } else if (activeTab === 'cekilis') {
        drawStatCard(ctx, {
            x: 44, y: 186, w: 274, h: 102,
            accent: '#facc15',
            label: 'ÇEKİLİŞ GALİBİYETİ',
            value: `${cekilisWins.toLocaleString('tr-TR')} Çekiliş`,
            subtext: 'Toplam kazanılan çekiliş'
        });
        drawStatCard(ctx, {
            x: 343, y: 186, w: 274, h: 102,
            accent: '#10b981',
            label: 'ÇEKİLİŞ PAPELİ',
            value: `${cekilisPapel.toLocaleString('tr-TR')} Papel`,
            subtext: 'Çekilişlerden kazanılan Papel'
        });
        drawStatCard(ctx, {
            x: 642, y: 186, w: 274, h: 102,
            accent: '#38bdf8',
            label: 'ÇEKİLİŞ XP',
            value: `${cekilisXp.toLocaleString('tr-TR')} XP`,
            subtext: 'Çekilişlerden kazanılan XP'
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

    // Alt sağ marka imzası
    ctx.textAlign = 'right';
    ctx.font = '600 10px Poppins';
    ctx.fillStyle = 'rgba(148, 163, 184, 0.45)';
    ctx.fillText(`${guildName.toUpperCase()}  •  MEMUR HÜSNÜ`, W - 36, H - 27);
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

module.exports = { renderProfileCardPNG };
