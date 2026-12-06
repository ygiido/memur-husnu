const {
    EmbedBuilder,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle
} = require('discord.js');
const { calculateLevel } = require('../config');
const { getDB, saveDB } = require('../db');

function parseDurationString(str) {
    if (!str) return null;
    const s = str.trim().toLowerCase();
    const match = s.match(/^(\d+)\s*(sn|saniye|sec|m|min|dakika|dk|saat|sa|h|gun|gün|g|d|day|w|hafta)?$/);
    if (!match) return null;
    const val = parseInt(match[1], 10);
    if (isNaN(val) || val <= 0) return null;
    const unit = match[2] || 'dk';

    if (['sn', 'saniye', 'sec'].includes(unit)) return val * 1000;
    if (['m', 'min', 'dakika', 'dk'].includes(unit)) return val * 60 * 1000;
    if (['h', 'saat', 'sa'].includes(unit)) return val * 60 * 60 * 1000;
    if (['d', 'gun', 'gün', 'g', 'day'].includes(unit)) return val * 24 * 60 * 60 * 1000;
    if (['w', 'hafta'].includes(unit)) return val * 7 * 24 * 60 * 60 * 1000;
    return val * 60 * 1000;
}

async function updateGiveawayMessage(guild, gw) {
    try {
        const channel = guild.channels.cache.get(gw.channelId) || await guild.channels.fetch(gw.channelId).catch(() => null);
        if (!channel) return;
        const msg = await channel.messages.fetch(gw.messageId).catch(() => null);
        if (!msg) return;

        const row = new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId(`btn_gw_join_${gw.messageId}`).setLabel(`Katıl (${(gw.participants || []).length})`).setStyle(ButtonStyle.Success),
            new ButtonBuilder().setCustomId(`btn_gw_list_${gw.messageId}`).setLabel('Katılımcılar').setStyle(ButtonStyle.Secondary)
        );

        await msg.edit({ components: [row] }).catch(() => { });
    } catch (e) { }
}

async function endGiveaway(guild, giveawayId, isReroll = false) {
    const db = getDB();
    const guildDb = db[guild.id];
    if (!guildDb || !guildDb.giveaways || !guildDb.giveaways[giveawayId]) return;
    const gw = guildDb.giveaways[giveawayId];
    if (gw.ended && !isReroll) return;

    const channel = guild.channels.cache.get(gw.channelId) || await guild.channels.fetch(gw.channelId).catch(() => null);
    if (!channel) return;

    let message;
    try {
        message = await channel.messages.fetch(gw.messageId).catch(() => null);
    } catch (e) { }

    const participants = gw.participants || [];
    let winners = [];

    if (participants.length === 0) {
        gw.ended = true;
        gw.winners = [];
        gw.endedAt = Date.now();
        saveDB(db);

        if (message) {
            const baseEmbed = (message.embeds && message.embeds[0]) ? EmbedBuilder.from(message.embeds[0]) : new EmbedBuilder();
            const embed = baseEmbed
                .setTitle(`ÇEKİLİŞ SONA ERDİ: ${gw.prize}`)
                .setColor(0x95a5a6)
                .setDescription(
                    `🎁 **Ödül:** **${gw.prize}**\n` +
                    `👑 **Kazanan Sayısı:** **${gw.winnersCount} Kişi**\n` +
                    `⏱️ **Bitti:** <t:${Math.floor(Date.now() / 1000)}:R>\n` +
                    `👤 **Başlatan:** <@${gw.hostedBy}>\n\n` +
                    `❌ **Yetersiz Katılım:** Çekilişe hiç kimse katılmadığı için kazanan belirlenemedi!`
                );

            const row = new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId('btn_gw_ended').setLabel('Çekiliş Sona Erdi').setStyle(ButtonStyle.Secondary).setDisabled(true)
            );

            await message.edit({ embeds: [embed], components: [row] }).catch(() => { });
            await channel.send(`📢 **Çekiliş Sona Erdi:** **${gw.prize}** çekilişine yeterli katılım olmadığı için kazanan seçilemedi.`).catch(() => { });
        }
        return;
    }

    const shuffled = [...participants].sort(() => 0.5 - Math.random());
    const count = Math.min(gw.winnersCount, shuffled.length);
    winners = shuffled.slice(0, count);

    gw.ended = true;
    gw.winners = winners;
    gw.endedAt = Date.now();
    saveDB(db);

    const winnersText = winners.map(id => `<@${id}>`).join(', ');

    let autoDeliverNote = '';
    const dmExplainParts = [];
    const papelMatch = gw.prize.match(/(\d[\d\.\,]*)\s*papel/i);
    const xpMatch = gw.prize.match(/(\d[\d\.\,]*)\s*(xp|exp|deneyim)/i);
    let matchingRole = null;

    let papelAmount = 0;
    let xpAmount = 0;

    if (papelMatch) {
        const rawNum = papelMatch[1].replace(/\./g, '').replace(/,/g, '');
        papelAmount = parseInt(rawNum, 10) || 0;
    }
    if (xpMatch) {
        const rawNum = xpMatch[1].replace(/\./g, '').replace(/,/g, '');
        xpAmount = parseInt(rawNum, 10) || 0;
    }

    if (papelAmount > 0 || xpAmount > 0) {
        for (const wId of winners) {
            if (!guildDb.users[wId]) guildDb.users[wId] = { jailCount: 0, minorJailCount: 0, sicilli: false, kufurUyari: 0, spamWarn: 0, xp: 0, level: 0, papel: 0 };
            const uData = guildDb.users[wId];
            uData.cekilisWins = (uData.cekilisWins || 0) + 1;

            if (papelAmount > 0) {
                uData.papel = (uData.papel || 0) + papelAmount;
                uData.cekilisPapel = (uData.cekilisPapel || 0) + papelAmount;
            }
            if (xpAmount > 0) {
                uData.xp = (uData.xp || 0) + xpAmount;
                uData.cekilisXp = (uData.cekilisXp || 0) + xpAmount;
                const newLvl = calculateLevel(uData.xp);
                if (newLvl > (uData.level || 0)) {
                    uData.level = newLvl;
                    const roleId = guildDb.levelRoles?.[String(newLvl)];
                    if (roleId) {
                        try {
                            const member = guild.members.cache.get(wId) || await guild.members.fetch(wId).catch(() => null);
                            if (member) await member.roles.add(roleId).catch(() => { });
                        } catch (e) { }
                    }
                }
            }
        }
        saveDB(db);

        const notes = [];
        if (papelAmount > 0) {
            notes.push(`💰 Kazananların cüzdanına **+${papelAmount.toLocaleString('tr-TR')} Papel**`);
            dmExplainParts.push(`Cüzdanınıza **+${papelAmount.toLocaleString('tr-TR')} Papel** aktarıldı.`);
        }
        if (xpAmount > 0) {
            notes.push(`⚡ Kazananların hesabına **+${xpAmount.toLocaleString('tr-TR')} XP**`);
            dmExplainParts.push(`Hesabınıza **+${xpAmount.toLocaleString('tr-TR')} XP** eklendi.`);
        }
        autoDeliverNote = `\n🎁 **Otomatik Teslim:** ${notes.join(' ve ')} tanımlandı!`;
    } else {
        const cleanPrizeName = gw.prize.replace(/rolü|rolu|role/gi, '').trim().toLowerCase();
        matchingRole = guild.roles.cache.find(r => r.name.toLowerCase() === cleanPrizeName || r.name.toLowerCase() === gw.prize.trim().toLowerCase());
        if (matchingRole) {
            for (const wId of winners) {
                if (!guildDb.users[wId]) guildDb.users[wId] = {};
                guildDb.users[wId].cekilisWins = (guildDb.users[wId].cekilisWins || 0) + 1;
                try {
                    const member = guild.members.cache.get(wId) || await guild.members.fetch(wId).catch(() => null);
                    if (member && !member.roles.cache.has(matchingRole.id)) {
                        await member.roles.add(matchingRole.id).catch(() => { });
                    }
                } catch (e) { }
            }
            saveDB(db);
            autoDeliverNote = `\n🎭 **Otomatik Teslim:** Kazanan üyelere <@&${matchingRole.id}> rolü bot tarafından otomatik olarak verildi!`;
            dmExplainParts.push(`Sunucuda **${matchingRole.name}** rolünüz profilinize otomatik olarak tanımlandı!`);
        } else {
            for (const wId of winners) {
                if (!guildDb.users[wId]) guildDb.users[wId] = {};
                guildDb.users[wId].cekilisWins = (guildDb.users[wId].cekilisWins || 0) + 1;
            }
            saveDB(db);
            autoDeliverNote = `\n📦 **Ödül Teslimi:** <@${gw.hostedBy}> lütfen kazanan üye(ler)e özel mesaj (DM) üzerinden ödüllerini iletiniz.`;
            dmExplainParts.push(`Ödülünüzü teslim almak için lütfen çekilişi düzenleyen <@${gw.hostedBy}> ile iletişime geçiniz veya yetkilinin size DM atmasını bekleyiniz.`);
        }
    }
    const dmExplain = dmExplainParts.join(' ') + ' /profil komutundan çekiliş başarılarınızı görebilirsiniz.';

    if (message) {
        const baseEmbed = (message.embeds && message.embeds[0]) ? EmbedBuilder.from(message.embeds[0]) : new EmbedBuilder();
        const embed = baseEmbed
            .setTitle(`ÇEKİLİŞ SONUÇLANDI: ${gw.prize}`)
            .setColor(0xf1c40f)
            .setDescription(
                `🎁 **Ödül:** **${gw.prize}**\n` +
                `👑 **Kazanan Sayısı:** **${gw.winnersCount} Kişi**\n` +
                `⏱️ **Bitti:** <t:${Math.floor(Date.now() / 1000)}:R>\n` +
                `👤 **Başlatan:** <@${gw.hostedBy}>\n` +
                `👥 **Toplam Katılımcı:** \`${participants.length} kişi\`\n\n` +
                `🏆 **KAZANANLAR:**\n${winnersText}` +
                autoDeliverNote
            );

        const row = new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId('btn_gw_ended').setLabel(`Çekiliş Tamamlandı (${participants.length} Katılımcı)`).setStyle(ButtonStyle.Success).setDisabled(true)
        );

        await message.edit({ embeds: [embed], components: [row] }).catch(() => { });
    }

    const winMsg = isReroll
        ? `🔄 **YENİDEN ÇEKİLİŞ (REROLL)!**\n🎁 **${gw.prize}** çekilişinin yeni kazananı: ${winnersText}! Tebrikler! 🎉${autoDeliverNote}`
        : `🎉 **ÇEKİLİŞ SONA ERDİ!**\n🎁 **${gw.prize}** ödülünün şanslı kazananı: ${winnersText}! Tebrik ederiz! 🥳🎊${autoDeliverNote}`;

    await channel.send(winMsg).catch(() => { });

    for (const wId of winners) {
        try {
            const user = guild.client.users.cache.get(wId) || await guild.client.users.fetch(wId);
            if (user) {
                await user.send(`🎉 Tebrikler! **${guild.name}** sunucusundaki **${gw.prize}** çekilişini kazandınız! 🎁\nℹ️ ${dmExplain}`).catch(() => { });
            }
        } catch (e) { }
    }
}

async function cancelGiveaway(guild, giveawayId) {
    const db = getDB();
    const guildDb = db[guild.id];
    if (!guildDb || !guildDb.giveaways || !guildDb.giveaways[giveawayId]) return;
    const gw = guildDb.giveaways[giveawayId];
    if (gw.ended && gw.cancelled) return;

    gw.ended = true;
    gw.cancelled = true;
    gw.endedAt = Date.now();
    saveDB(db);

    const channel = guild.channels.cache.get(gw.channelId) || await guild.channels.fetch(gw.channelId).catch(() => null);
    if (!channel) return;

    try {
        const message = await channel.messages.fetch(gw.messageId).catch(() => null);
        if (message) {
            const baseEmbed = (message.embeds && message.embeds[0]) ? EmbedBuilder.from(message.embeds[0]) : new EmbedBuilder();
            const embed = baseEmbed
                .setTitle(`ÇEKİLİŞ İPTAL EDİLDİ: ${gw.prize}`)
                .setColor(0xed4245)
                .setDescription(
                    `🎁 **Ödül:** **${gw.prize}**\n` +
                    `👤 **Başlatan:** <@${gw.hostedBy}>\n\n` +
                    `❌ **Bu çekiliş bir yönetici tarafından iptal edildi.**`
                );

            const row = new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId('btn_gw_cancelled').setLabel('Çekiliş İptal Edildi').setStyle(ButtonStyle.Danger).setDisabled(true)
            );

            await message.edit({ embeds: [embed], components: [row] }).catch(() => { });
        }
    } catch (e) { }

    await channel.send(`🚫 **Çekiliş İptal Edildi:** **${gw.prize}** çekilişi bir yetkili tarafından iptal edilmiştir.`).catch(() => { });
}

module.exports = {
    parseDurationString,
    updateGiveawayMessage,
    endGiveaway,
    cancelGiveaway
};
