const { createCanvas, GlobalFonts } = require('@napi-rs/canvas');
const path = require('path');
const fs = require('fs');

const FONT_DIR = path.join(__dirname, 'fonts');
let fontsRegistered = false;

function ensureFonts() {
    if (fontsRegistered) return;
    const files = [
        { file: 'Poppins-Regular.ttf', family: 'Poppins' },
        { file: 'Poppins-SemiBold.ttf', family: 'Poppins' },
        { file: 'Poppins-Bold.ttf', family: 'Poppins' }
    ];
    for (const f of files) {
        const fullPath = path.join(FONT_DIR, f.file);
        if (fs.existsSync(fullPath)) {
            try { GlobalFonts.registerFromPath(fullPath, f.family); } catch (e) { }
        }
    }
    fontsRegistered = true;
}

function drawRoundedRect(ctx, x, y, w, h, r) {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + w - radius, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
    ctx.lineTo(x + w, y + h - radius);
    ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
    ctx.lineTo(x + radius, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.closePath();
}

function drawStatGlass(ctx, { x, y, w, h, accent, label, value, subtext }) {
    ctx.save();
    drawRoundedRect(ctx, x, y, w, h, 16);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
    ctx.fill();
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = `${accent}60`;
    ctx.stroke();

    drawRoundedRect(ctx, x + 16, y - 1, 46, 3.5, 2);
    ctx.fillStyle = accent;
    ctx.shadowColor = accent;
    ctx.shadowBlur = 10;
    ctx.fill();
    ctx.shadowBlur = 0;

    ctx.textAlign = 'left';
    ctx.font = '600 11px Poppins';
    ctx.fillStyle = '#94a3b8';
    ctx.fillText(label, x + 16, y + 26);

    ctx.font = '700 24px Poppins';
    ctx.fillStyle = '#f8fafc';
    ctx.fillText(value, x + 16, y + 58);

    if (subtext) {
        ctx.font = '500 12px Poppins';
        ctx.fillStyle = '#94a3b8';
        ctx.fillText(subtext, x + 16, y + 82);
    }
    ctx.restore();
}

/**
 * #market kanalı için tam genişlik (embedsiz) neon mağaza vitrin bannerı (960x210).
 */
function renderMarketHeaderBannerPNG({
    guildName = 'MARTIANS',
    piyangoHavuz = 500000,
    piyangoKatilimci = 0,
    boostCount = 0,
    permanentCount = 0
} = {}) {
    ensureFonts();

    const W = 960;
    const H = 210;
    const canvas = createCanvas(W, H);
    const ctx = canvas.getContext('2d');

    // 1. Koyu uzay/obsidian arka plan (/profil ile birebir uyumlu)
    const bgGrad = ctx.createLinearGradient(0, 0, W, H);
    bgGrad.addColorStop(0, '#090d16');
    bgGrad.addColorStop(0.5, '#11182a');
    bgGrad.addColorStop(1, '#0a0f1c');
    drawRoundedRect(ctx, 0, 0, W, H, 24);
    ctx.fillStyle = bgGrad;
    ctx.fill();

    ctx.save();
    drawRoundedRect(ctx, 0, 0, W, H, 24);
    ctx.clip();

    // 2. Yumuşak ortam ışıkları
    const orb1 = ctx.createRadialGradient(140, 45, 10, 140, 45, 310);
    orb1.addColorStop(0, 'rgba(99, 102, 241, 0.34)');
    orb1.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = orb1;
    ctx.fillRect(0, 0, W, H);

    const orb2 = ctx.createRadialGradient(820, 175, 10, 820, 175, 300);
    orb2.addColorStop(0, 'rgba(250, 204, 21, 0.24)');
    orb2.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = orb2;
    ctx.fillRect(0, 0, W, H);

    const orb3 = ctx.createRadialGradient(540, 15, 5, 540, 15, 240);
    orb3.addColorStop(0, 'rgba(56, 189, 248, 0.18)');
    orb3.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = orb3;
    ctx.fillRect(0, 0, W, H);

    // 3. İnce noktalı teknoloji ızgarası
    ctx.fillStyle = 'rgba(255, 255, 255, 0.032)';
    for (let gx = 20; gx < W; gx += 24) {
        for (let gy = 20; gy < H; gy += 24) {
            ctx.fillRect(gx, gy, 1.5, 1.5);
        }
    }

    // 4. Üst ince neon şerit
    const topBarGrad = ctx.createLinearGradient(0, 0, W, 0);
    topBarGrad.addColorStop(0, '#38bdf8');
    topBarGrad.addColorStop(0.5, '#6366f1');
    topBarGrad.addColorStop(1, '#facc15');
    ctx.fillStyle = topBarGrad;
    ctx.fillRect(0, 0, W, 4.5);

    // 5. Sol Marka & Başlık
    const leftX = 38;

    const tagText = 'RESMİ PAPEL MAĞAZASI';
    ctx.font = '700 11px Poppins';
    const tagW = ctx.measureText(tagText).width + 28;
    drawRoundedRect(ctx, leftX, 32, tagW, 26, 13);
    ctx.fillStyle = 'rgba(56, 189, 248, 0.14)';
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(leftX + 12, 45, 3.5, 0, Math.PI * 2);
    ctx.fillStyle = '#38bdf8';
    ctx.fill();

    ctx.fillStyle = '#e0f2fe';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(tagText, leftX + 22, 45.5);
    ctx.textBaseline = 'alphabetic';

    const cleanGuild = String(guildName || 'MARTIANS').toLocaleUpperCase('tr-TR').slice(0, 18);
    ctx.font = '700 42px Poppins';
    ctx.fillStyle = '#f8fafc';
    ctx.shadowColor = 'rgba(99, 102, 241, 0.5)';
    ctx.shadowBlur = 16;
    ctx.fillText(`${cleanGuild} MARKET`, leftX, 114);
    ctx.shadowBlur = 0;

    ctx.font = '500 14.5px Poppins';
    ctx.fillStyle = '#94a3b8';
    ctx.fillText('2x Güçlendirici Boostlar, Kalıcı Özel Roller ve 2027 Piyango', leftX, 146);

    ctx.font = '600 11px Poppins';
    ctx.fillStyle = '#475569';
    ctx.fillText('MEMUR HÜSNÜ EKONOMİ SİSTEMİ  •  ANINDA OTOMATİK TESLİMAT', leftX, 178);

    // 6. Sağ 2'li Cam İstatistik Kutusu
    const totalRoles = (boostCount || 0) + (permanentCount || 0);
    drawStatGlass(ctx, {
        x: 500, y: 52, w: 214, h: 104,
        accent: '#facc15',
        label: 'PİYANGO HAVUZU',
        value: `${Number(piyangoHavuz || 500000).toLocaleString('tr-TR')} P`,
        subtext: `${piyangoKatilimci} katılımcı • Bilet 100 Papel`
    });
    drawStatGlass(ctx, {
        x: 730, y: 52, w: 196, h: 104,
        accent: '#38bdf8',
        label: 'AKTİF VİTRİN',
        value: `${totalRoles} Özel Rol`,
        subtext: `${boostCount} Boost  •  ${permanentCount} Kalıcı`
    });

    ctx.restore();

    drawRoundedRect(ctx, 1, 1, W - 2, H - 2, 23);
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.stroke();

    return canvas.toBuffer('image/png');
}

module.exports = { renderMarketHeaderBannerPNG };
