const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');

function getYilbasiAgacData(total = 0) {
    const levels = [
        { level: 1, title: 'Yeni Dikilmiş Kış Fidanı 🌱', min: 0, max: 25, img: 'https://images.unsplash.com/photo-1517299321609-52687d1bc55a?w=600&q=80' },
        { level: 2, title: 'Büyüyen Kar Çamı 🌲', min: 25, max: 70, img: 'https://images.unsplash.com/photo-1512474932049-78ac69ede12c?w=600&q=80' },
        { level: 3, title: 'Işıklandırılmış Yılbaşı Çamı ✨', min: 70, max: 150, img: 'https://images.unsplash.com/photo-1513297887119-d46091b24bfa?w=600&q=80' },
        { level: 4, title: 'Süslü & Parıltılı Yılbaşı Ağacı 🎄', min: 150, max: 300, img: 'https://images.unsplash.com/photo-1543589077-47d81606c1bf?w=600&q=80' },
        { level: 5, title: 'Efsanevi Krallık Yılbaşı Ağacı ⭐', min: 300, max: 300, img: 'https://images.unsplash.com/photo-1482517967863-00e15c9b44be?w=600&q=80' }
    ];

    for (let i = 0; i < levels.length; i++) {
        if (total < levels[i].max || i === levels.length - 1) {
            const currentLvl = levels[i];
            const needed = currentLvl.max - currentLvl.min;
            const progress = total - currentLvl.min;
            const percent = currentLvl.level === 5 ? 100 : Math.min(100, Math.floor((progress / Math.max(1, needed)) * 100));
            const filled = Math.min(10, Math.floor(percent / 10));
            const bar = '█'.repeat(filled) + '░'.repeat(10 - filled);
            return {
                ...currentLvl,
                percent,
                bar,
                nextNeed: currentLvl.level === 5 ? 0 : (currentLvl.max - total)
            };
        }
    }
}

const ETKINLIK_ROLLER_CONFIG = [
    { id: 'btn_ev_kardanadam', roleName: '⛄ Kardan Adam', color: '#00ffff' },
    { id: 'btn_ev_geyik', roleName: '🦌 Kutup Geyiği', color: '#e67e22' },
    { id: 'btn_ev_noel', roleName: '🎅 Noel Şapkası', color: '#e74c3c' },
    { id: 'btn_ev_kartanesi', roleName: '❄️ Kar Tanesi', color: '#ecf0f1' },
    { id: 'btn_ev_sicakcikolata', roleName: '☕ Sıcak Çikolata', color: '#964B00' }
];

function buildEtkinlikRolePanel() {
    const embed = new EmbedBuilder()
        .setTitle('❄️ Memur Hüsnü Kış Festivali — Eğlence Rolleri')
        .setDescription(
            `Aralık ayı boyunca sunucumuzu renklendirecek eğlenceli kış rollerini aşağıdaki butonlara tıklayarak seçebilirsiniz!\n\n` +
            `⛄ **Kardan Adam**\n` +
            `🦌 **Kutup Geyiği**\n` +
            `🎅 **Noel Şapkası**\n` +
            `❄️ **Kar Tanesi**\n` +
            `☕ **Sıcak Çikolata**\n\n` +
            `📌 **Kural:** Her üye aynı anda en fazla **1 adet** eğlence rolü taşıyabilir. Başka bir butona tıkladığınızda eski rolünüz otomatik değiştirilir; aynı butona tekrar tıklarsanız rol üzerinizden çıkarılır.\n\n` +
            `💡 *Bu rollerden herhangi birini üzerine alan üyelerimiz etkinlik katılımcısı olarak kaydedilecek ve etkinlik sonunda açılacak özel **2027 Hatıra Rolü** kazanacaktır!*`
        )
        .setColor(0x2ecc71)
        .setImage('https://images.unsplash.com/photo-1512389142860-9c449e58a543?w=1000&q=80')
        .setFooter({ text: 'Memur Hüsnü Kış Festivali • Tekil rol seçimi' })
        .setTimestamp();

    const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId('btn_ev_kardanadam').setLabel('Kardan Adam').setEmoji('⛄').setStyle(ButtonStyle.Primary),
        new ButtonBuilder().setCustomId('btn_ev_geyik').setLabel('Kutup Geyiği').setEmoji('🦌').setStyle(ButtonStyle.Secondary),
        new ButtonBuilder().setCustomId('btn_ev_noel').setLabel('Noel Şapkası').setEmoji('🎅').setStyle(ButtonStyle.Danger),
        new ButtonBuilder().setCustomId('btn_ev_kartanesi').setLabel('Kar Tanesi').setEmoji('❄️').setStyle(ButtonStyle.Success),
        new ButtonBuilder().setCustomId('btn_ev_sicakcikolata').setLabel('Sıcak Çikolata').setEmoji('☕').setStyle(ButtonStyle.Secondary)
    );

    return { embeds: [embed], components: [row] };
}

module.exports = {
    getYilbasiAgacData,
    ETKINLIK_ROLLER_CONFIG,
    buildEtkinlikRolePanel
};
