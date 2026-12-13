const {
    EmbedBuilder,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    StringSelectMenuBuilder
} = require('discord.js');
const { formatDurationLabel, formatMarketBonusLabel } = require('../config');
const { ensureGuildDB, saveDB } = require('../db');
const { COMMUNITY_ROLE_ID, hasCommunityRole, getEffectiveMarketPrice } = require('./themes');

function formatCleanMarketDuration(days) {
    if (!days || days <= 0) return 'Kalıcı';
    if (days === 7) return '1 Hafta';
    if (days === 14) return '2 Hafta';
    if (days === 30) return '1 Ay';
    return `${days} Gün`;
}

function splitMarketRoles(marketRoles = []) {
    const list = Array.isArray(marketRoles) ? marketRoles : [];
    const isBoostOrTimed = (item) =>
        (Number(item.xpMultiplier) || 1) > 1 ||
        (Number(item.papelMultiplier) || 1) > 1 ||
        (Number(item.durationDays) || 0) > 0;

    const boostRoles = list.filter(isBoostOrTimed).sort((a, b) => (a.price || 0) - (b.price || 0));
    const permanentRoles = list.filter(item => !isBoostOrTimed(item)).sort((a, b) => (a.price || 0) - (b.price || 0));
    return { boostRoles, permanentRoles };
}

function getMarketRoleSelectEmoji(item) {
    const xpM = Number(item.xpMultiplier) || 1;
    const papelM = Number(item.papelMultiplier) || 1;
    if (xpM > 1 && papelM > 1) return '🌟';
    if (xpM > 1) return '⚡';
    if (papelM > 1) return '💵';
    return (item.durationDays && item.durationDays > 0) ? '⏳' : '👑';
}

function buildMarketView(guild, guildDb, user) {
    const uData = (guildDb.users && guildDb.users[user.id]) || {};
    const userPapel = uData.papel || 0;
    const marketRoles = guildDb.marketRoles || [];
    const hasTicket = Boolean(guildDb.piyango?.biletler?.[user.id]);
    const rawTicket = hasTicket ? guildDb.piyango.biletler[user.id] : null;
    const ticketNo = typeof rawTicket === 'object' && rawTicket !== null ? rawTicket.no : rawTicket;
    const piyangoKatilimci = Object.keys(guildDb.piyango?.biletler || {}).length;
    const piyangoHavuz = 500000 + (piyangoKatilimci * 100);

    const selectOptions = [];
    let marketListing = '';

    if (marketRoles.length === 0) {
        marketListing = '> ⚠️ *Şu anda markette satışta olan aktif bir rol bulunmuyor.*';
    } else {
        marketListing = marketRoles.map((item, idx) => {
            const role = guild.roles.cache.get(item.roleId);
            const rName = role ? role.name : 'Silinmiş Rol';
            const durTag = formatDurationLabel(item.durationDays);
            const isTemp = item.durationDays && item.durationDays > 0;
            const durDisplay = isTemp ? `⏳ **${durTag}** *(Süre bitince otomatik kaldırılır)*` : '♾️ **Kalıcı (Ömür Boyu)**';
            const bonusLabel = formatMarketBonusLabel(item);
            const descBonus = bonusLabel ? ` • ${bonusLabel}` : '';

            selectOptions.push({
                label: `${isTemp ? `${durTag} ` : ''}${rName}`.slice(0, 100),
                description: `${item.price.toLocaleString('tr-TR')} Papel — ${durTag}${descBonus}`.slice(0, 100),
                value: item.roleId,
                emoji: isTemp ? '⏳' : '👑'
            });

            if (bonusLabel) {
                return (
                    `> 🛒 **#${idx + 1} — <@&${item.roleId}>**\n` +
                    `> ├ 💰 **Fiyat:** \`${item.price.toLocaleString('tr-TR')} Papel\` 💵\n` +
                    `> ├ ✨ **Özellik:** **${bonusLabel}**\n` +
                    `> └ ⏱️ **Kullanım:** ${durDisplay}`
                );
            }
            return (
                `> 🛒 **#${idx + 1} — <@&${item.roleId}>**\n` +
                `> ├ 💰 **Fiyat:** \`${item.price.toLocaleString('tr-TR')} Papel\` 💵\n` +
                `> └ ⏱️ **Kullanım:** ${durDisplay}`
            );
        }).join('\n\n');
    }

    const ticketStatusText = hasTicket
        ? `🎟️ **Piyango Biletiniz:** \`#${ticketNo}\` *(Alındı)* ✅\n> 🏆 **Güncel İkramiye Havuzu:** \`${piyangoHavuz.toLocaleString('tr-TR')} Papel\` *(500.000 Temel + ${piyangoKatilimci} Katılımcı)*`
        : `🎟️ **Milli Piyango Bileti:** \`100 Papel\` *(Aşağıdaki butondan satın alabilirsiniz)*\n> 🏆 **Güncel İkramiye Havuzu:** \`${piyangoHavuz.toLocaleString('tr-TR')} Papel\` *(500.000 Temel + ${piyangoKatilimci} Katılımcı)*`;

    const embed = new EmbedBuilder()
        .setAuthor({ name: `${guild.name} • Resmi Papel Marketi`, iconURL: guild.iconURL({ dynamic: true }) || undefined })
        .setTitle('🏪 Sunucu Mağazası & Rol Satın Alım Noktası')
        .setColor(0x5865F2)
        .setDescription(
            `💳 **Mevcut Bakiyeniz:** \`${userPapel.toLocaleString('tr-TR')} Papel\` 💵\n\n` +
            `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n` +
            `### 🎟️ 2027 Yılbaşı Özel Ürünü\n` +
            `> ${ticketStatusText}\n\n` +
            `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n` +
            `### 🛍️ Satışta Olan Roller & Ayrıcalıklar\n\n` +
            `${marketListing}\n\n` +
            `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n` +
            `💡 **Nasıl Satın Alınır?**\n` +
            `• Aşağıdaki menüden almak istediğiniz rolü seçin, onay ekranı üzerinden işlemi güvenle tamamlayın.\n` +
            `• Süreli rollerin süresi bittiğinde bot rolü profilinizden güvenle geri alır.`
        )
        .setThumbnail(guild.iconURL({ dynamic: true, size: 256 }) || undefined)
        .setFooter({ text: guildDb.botKomutKanal ? `${guild.name} Resmi Papel Marketi • Memur Hüsnü` : 'Not: Bu market ekranı ve işlemler sadece size özeldir • Memur Hüsnü' })
        .setTimestamp();

    const components = [];
    if (selectOptions.length > 0) {
        components.push(new ActionRowBuilder().addComponents(
            new StringSelectMenuBuilder()
                .setCustomId('user_buy_market_role')
                .setPlaceholder('🛒 Satın almak istediğiniz rolü seçin...')
                .addOptions(selectOptions.slice(0, 25))
        ));
    }

    components.push(new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId('btn_market_my_profile').setLabel('Profilim').setStyle(ButtonStyle.Success),
        new ButtonBuilder().setCustomId('btn_open_theme_shop').setLabel('Kart Temaları').setEmoji('🎨').setStyle(ButtonStyle.Primary),
        new ButtonBuilder().setCustomId('btn_open_market_view').setLabel('Yenile').setStyle(ButtonStyle.Secondary),
        new ButtonBuilder().setCustomId('btn_profile_how_it_works').setLabel('Nasıl Kazanılır?').setStyle(ButtonStyle.Secondary),
        new ButtonBuilder().setCustomId('btn_market_buy_lottery').setLabel(hasTicket ? 'Biletim: #' + ticketNo : 'Piyango (100 Papel)').setEmoji('🎟️').setStyle(hasTicket ? ButtonStyle.Secondary : ButtonStyle.Danger).setDisabled(hasTicket)
    ));

    return { embeds: [embed], components, ephemeral: true };
}

function buildPublicMarketPayload(guild, guildDb) {
    const marketRoles = Array.isArray(guildDb.marketRoles)
        ? [...guildDb.marketRoles].sort((a, b) => (b.price || 0) - (a.price || 0))
        : [];

    const selectOptions = [];
    let lines = [];

    if (marketRoles.length === 0) {
        lines.push('Şu anda markette satışta rol bulunmuyor.');
    } else {
        for (const item of marketRoles) {
            const role = guild.roles.cache.get(item.roleId);
            const rName = role ? role.name : 'Silinmiş Rol';
            const isTemp = Boolean(item.durationDays && item.durationDays > 0);
            const cleanDur = formatCleanMarketDuration(item.durationDays);
            const bonusLabel = formatMarketBonusLabel(item);

            const extras = [];
            if (isTemp) extras.push(cleanDur);
            if (bonusLabel) extras.push(bonusLabel);

            const extraInline = extras.length > 0 ? ` *(${extras.join(' · ')})*` : '';
            lines.push(`✦ <@&${item.roleId}> · **${(item.price || 0).toLocaleString('tr-TR')} papel** 🪙${extraInline}`);

            const descParts = [`${(item.price || 0).toLocaleString('tr-TR')} papel`];
            if (isTemp) descParts.push(cleanDur);
            if (bonusLabel) descParts.push(bonusLabel);

            selectOptions.push({
                label: rName.slice(0, 100),
                description: descParts.join(' · ').slice(0, 100),
                value: item.roleId
            });
        }
    }

    const embed = new EmbedBuilder()
        .setTitle('Rol marketi')
        .setColor(0x2B2D31)
        .setDescription(
            `${lines.join('\n')}\n\n` +
            `Almak istediğin rolü menüden seç. Onay vermeden bakiyen değişmez.`
        );

    const components = [];
    if (selectOptions.length > 0) {
        components.push(new ActionRowBuilder().addComponents(
            new StringSelectMenuBuilder()
                .setCustomId('user_buy_market_role')
                .setPlaceholder('Almak istediğin rolü seç')
                .addOptions(selectOptions.slice(0, 25))
        ));
    }

    components.push(new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId('btn_market_my_profile').setLabel('Profilini aç').setStyle(ButtonStyle.Success),
        new ButtonBuilder().setCustomId('btn_open_theme_shop').setLabel('Kart temaları').setEmoji('🎨').setStyle(ButtonStyle.Primary),
        new ButtonBuilder().setCustomId('btn_profile_how_it_works').setLabel('Nasıl kazanılır?').setStyle(ButtonStyle.Secondary),
        new ButtonBuilder().setCustomId('btn_public_market_buy_lottery').setLabel('Piyango (100 papel)').setEmoji('🎟️').setStyle(ButtonStyle.Secondary)
    ));

    return {
        content: '',
        embeds: [embed],
        files: [],
        attachments: [],
        components
    };
}

async function syncPublicMarketShowcase(guild, db, logFn = () => { }) {
    if (!guild || !db) return;
    ensureGuildDB(db, guild.id);
    const chId = db[guild.id].marketShowcaseChannelId;
    if (!chId) return;

    const channel = guild.channels.cache.get(chId) || await guild.channels.fetch(chId).catch(() => null);
    if (!channel || !channel.isTextBased()) return;

    const payload = buildPublicMarketPayload(guild, db[guild.id]);

    // Eski 3-mesajlı (banner/boost/main) vitrin mesajları varsa temizle
    const savedMulti = db[guild.id].marketShowcaseMessages || null;
    if (savedMulti) {
        const idsToRemove = [savedMulti.bannerId, savedMulti.boostId, savedMulti.mainId].filter(Boolean);
        for (const msgId of idsToRemove) {
            const oldMsg = await channel.messages.fetch(msgId).catch(() => null);
            if (oldMsg) await oldMsg.delete().catch(() => { });
        }
        delete db[guild.id].marketShowcaseMessages;
    }

    // Mevcut tek vitrin mesajı varsa yerinde güncelle
    const existingId = db[guild.id].marketShowcaseMessageId;
    if (existingId) {
        const existingMsg = await channel.messages.fetch(existingId).catch(() => null);
        if (existingMsg) {
            await existingMsg.edit(payload).catch(() => { });
            saveDB(db);
            return;
        }
    }

    try {
        const sent = await channel.send(payload);
        db[guild.id].marketShowcaseMessageId = sent.id;
        saveDB(db);
        logFn(`🏪 [MARKET VİTRİNİ]: #${channel.name} kanalına sade tek-mesaj rol marketi kuruldu.`);
    } catch (e) {
        logFn(`⚠️ [MARKET VİTRİN HATA]: ${e.message}`);
    }
}

/**
 * Satın alma öncesi yanlış tıklamayı önleyen kişiye özel Onay Ekranı oluşturur.
 */
function buildMarketPurchaseConfirm(guild, guildDb, member, user, targetRoleId) {
    const marketRoles = guildDb.marketRoles || [];
    const item = marketRoles.find(r => r.roleId === targetRoleId);

    if (!item) {
        return { error: '❌ Bu rol artık markette satışta değil.' };
    }

    if (member && member.roles && member.roles.cache && member.roles.cache.has(targetRoleId)) {
        return { error: '⚠️ Zaten bu role sahipsiniz!' };
    }

    const isCommunity = hasCommunityRole(member, guild);
    const finalPrice = getEffectiveMarketPrice(item.price, isCommunity);
    const uData = (guildDb.users && guildDb.users[user.id]) || {};
    const currentPapel = uData.papel || 0;

    if (currentPapel < finalPrice) {
        return {
            error: `❌ Yetersiz bakiye! Bu rolü satın almak için **${finalPrice.toLocaleString('tr-TR')} Papel** gerekiyor. Mevcut bakiyeniz: **${currentPapel.toLocaleString('tr-TR')} Papel** *(+${(finalPrice - currentPapel).toLocaleString('tr-TR')} Papel daha lazım)*.`
        };
    }

    const roleObj = guild.roles.cache.get(targetRoleId);
    const embedColor = (roleObj && roleObj.color) ? roleObj.color : 0xF59E0B;
    const isTemp = item.durationDays && item.durationDays > 0;
    const cleanDur = formatCleanMarketDuration(item.durationDays);
    const bonusLbl = formatMarketBonusLabel(item);
    const remainingPapel = currentPapel - finalPrice;
    const isBuyingCommunityRole = targetRoleId === COMMUNITY_ROLE_ID || (roleObj?.name || '').toLowerCase().includes('community');

    const priceLine = isCommunity && finalPrice < item.price
        ? `> 💰 **Fiyat:** ~~${item.price.toLocaleString('tr-TR')}~~ **\`${finalPrice.toLocaleString('tr-TR')} Papel\`** *(-%20 Community İndirimi)*`
        : `> 💰 **Fiyat:** \`${finalPrice.toLocaleString('tr-TR')} Papel\``;

    const lines = [
        `> 🎭 **Seçilen Rol:** <@&${targetRoleId}>`,
        priceLine,
        `> ⏱️ **Kullanım Süresi:** ${isTemp ? `⏳ **${cleanDur}** *(Süre bitince otomatik kaldırılır)*` : '♾️ **Kalıcı (Ömür Boyu)**'}`
    ];
    if (bonusLbl) {
        lines.push(`> ✨ **Aktif Özellik:** **${bonusLbl}**`);
    }
    if (isBuyingCommunityRole) {
        lines.push('');
        lines.push('🌐 **Community Rolü Avantajları:**');
        lines.push('• Markette tüm roller, boostlar ve temalarda **%20 indirim**');
        lines.push('• `/gunluk` ödülünde kalıcı **+%10 fazla Papel**');
        lines.push('• `/profil` kartında özel **`COMMUNITY`** damgası + 3 özel tema kilidi');
        lines.push('• Mini oyunlarda kazançta **+%15 bonus**, kayıpta **%20 sigorta** *(günlük maks 100 Papel)*');
    }
    lines.push('');
    lines.push(`💳 **Bakiye Özeti:** \`${currentPapel.toLocaleString('tr-TR')} Papel\` ➔ **\`${remainingPapel.toLocaleString('tr-TR')} Papel\`**`);

    const embed = new EmbedBuilder()
        .setTitle('🛒 Satın Alma Onayı')
        .setColor(embedColor)
        .setDescription(
            `Aşağıdaki rolü satın almak üzeresin. Onayladığında Papel bakiyenden düşülecek ve rol anında profiline tanımlanacaktır.\n\n` +
            lines.join('\n')
        )
        .setFooter({ text: `${guild.name} Market • İşlemi tamamlamak için Onayla butonuna tıkla` })
        .setTimestamp();

    const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId(`btn_confirm_buy_role_${targetRoleId}`)
            .setLabel(`Onayla ve Satın Al (${finalPrice.toLocaleString('tr-TR')} Papel)`)
            .setEmoji('✅')
            .setStyle(ButtonStyle.Success),
        new ButtonBuilder()
            .setCustomId('btn_cancel_buy_role')
            .setLabel('Vazgeç')
            .setEmoji('❌')
            .setStyle(ButtonStyle.Danger)
    );

    return { payload: { embeds: [embed], components: [row], ephemeral: true } };
}

/**
 * Onay butonuna tıklandığında bakiyeyi tekrar doğrulayarak satın almayı atomik olarak gerçekleştirir.
 */
async function executeMarketRolePurchase(interaction, db, guildId, targetRoleId) {
    ensureGuildDB(db, guildId);
    const marketRoles = db[guildId].marketRoles || [];
    const item = marketRoles.find(r => r.roleId === targetRoleId);

    if (!item) {
        return interaction.update({ content: '❌ Bu rol artık markette satışta değil.', embeds: [], components: [] }).catch(() => { });
    }

    if (interaction.member.roles.cache.has(targetRoleId)) {
        return interaction.update({ content: '⚠️ Zaten bu role sahipsiniz!', embeds: [], components: [] }).catch(() => { });
    }

    if (!db[guildId].users[interaction.user.id]) {
        db[guildId].users[interaction.user.id] = { jailCount: 0, minorJailCount: 0, sicilli: false, kufurUyari: 0, spamWarn: 0 };
    }
    const uData = db[guildId].users[interaction.user.id];
    if (uData.papel === undefined) uData.papel = 0;
    if (uData.spentPapel === undefined) uData.spentPapel = 0;

    const isCommunity = hasCommunityRole(interaction.member, interaction.guild);
    const finalPrice = getEffectiveMarketPrice(item.price, isCommunity);

    if (uData.papel < finalPrice) {
        return interaction.update({
            content: `❌ Yetersiz bakiye! Bu rolü satın almak için **${finalPrice.toLocaleString('tr-TR')} Papel** gerekiyor. Mevcut bakiyeniz: **${uData.papel.toLocaleString('tr-TR')} Papel**.`,
            embeds: [],
            components: []
        }).catch(() => { });
    }

    uData.papel -= finalPrice;
    uData.spentPapel += finalPrice;

    const isTemporary = item.durationDays && item.durationDays > 0;
    let expiresAt = null;

    if (isTemporary) {
        expiresAt = Date.now() + (item.durationDays * 24 * 60 * 60 * 1000);
        if (!Array.isArray(db[guildId].tempUserRoles)) db[guildId].tempUserRoles = [];
        db[guildId].tempUserRoles = db[guildId].tempUserRoles.filter(tr => !(tr.userId === interaction.user.id && tr.roleId === targetRoleId));
        db[guildId].tempUserRoles.push({
            userId: interaction.user.id,
            roleId: targetRoleId,
            expiresAt,
            purchasedAt: Date.now()
        });
    }

    saveDB(db);

    try {
        await interaction.member.roles.add(targetRoleId);
        const cleanDur = formatCleanMarketDuration(item.durationDays);
        const durText = isTemporary
            ? `\n⏳ **Süre:** **${cleanDur}** *(Bitiş: <t:${Math.floor(expiresAt / 1000)}:R>)*`
            : '\n♾️ **Süre:** **Kalıcı (Ömür Boyu)**';
        const bonusLbl = formatMarketBonusLabel(item);
        const bonusText = bonusLbl ? `\n✨ **Aktif Özellik:** **${bonusLbl}** *(Rol sende olduğu sürece otomatik işler)*` : '';
        const discountNote = isCommunity && finalPrice < item.price ? ' *(-%20 Community İndirimi)*' : '';

        return interaction.update({
            content: `🎉 Tebrikler! **${finalPrice.toLocaleString('tr-TR')} Papel**${discountNote} karşılığında <@&${targetRoleId}> rolünü başarıyla satın aldınız!${durText}${bonusText}\n💵 Kalan Bakiyeniz: **${uData.papel.toLocaleString('tr-TR')} Papel**`,
            embeds: [],
            components: []
        }).catch(() => { });
    } catch (err) {
        // Rol verilemezse bakiyeyi ve süreli kaydı eksiksiz iade et
        uData.papel += finalPrice;
        uData.spentPapel -= finalPrice;
        if (isTemporary && Array.isArray(db[guildId].tempUserRoles)) {
            db[guildId].tempUserRoles = db[guildId].tempUserRoles.filter(tr => !(tr.userId === interaction.user.id && tr.roleId === targetRoleId));
        }
        saveDB(db);
        return interaction.update({
            content: `❌ Rol verilirken bir hata oluştu (Yetki sırası hatası olabilir). Papel bakiyenizden düşülmedi. Hata: ${err.message}`,
            embeds: [],
            components: []
        }).catch(() => { });
    }
}

/**
 * Süresi dolan süreli market/boost rollerini kaldırır ve üyeye şık bir DM bildirimi gönderir.
 */
async function processExpiredTempRoles(guild, db) {
    const guildDb = db[guild.id];
    if (!guildDb || !Array.isArray(guildDb.tempUserRoles) || guildDb.tempUserRoles.length === 0) {
        return false;
    }

    const now = Date.now();
    const remainingRoles = [];
    let changed = false;

    for (const item of guildDb.tempUserRoles) {
        if (item.expiresAt <= now) {
            changed = true;
            const roleObj = guild.roles.cache.get(item.roleId);
            const roleName = roleObj ? roleObj.name : 'Süreli Rol';
            const marketItem = (guildDb.marketRoles || []).find(r => r.roleId === item.roleId);
            const bonusLbl = formatMarketBonusLabel(marketItem);
            const marketChannelMention = guildDb.marketShowcaseChannelId ? `<#${guildDb.marketShowcaseChannelId}>` : '`/market`';

            const mem = guild.members.cache.get(item.userId) || await guild.members.fetch(item.userId).catch(() => null);
            if (mem) {
                await mem.roles.remove(item.roleId).catch(() => { });

                // Üyeye DM'den süreli rol / boost bitiş bildirimi gönder (DM kapalıysa sessizce geç)
                const dmEmbed = new EmbedBuilder()
                    .setTitle('⏳ Süreli Rolünün Süresi Doldu')
                    .setColor(0xF59E0B)
                    .setDescription(
                        `**${guild.name}** sunucusunda kullandığın **${roleName}** rolünün süresi sona erdi ve profilinden otomatik olarak kaldırıldı.\n\n` +
                        (bonusLbl ? `✨ **Sona Eren Özellik:** **${bonusLbl}**\n` : '') +
                        `🛒 Dilediğin zaman ${marketChannelMention} üzerinden yeniden satın alıp aktif edebilirsin!`
                    )
                    .setFooter({ text: `${guild.name} • Memur Hüsnü Market Sistemi` })
                    .setTimestamp();

                mem.send({ embeds: [dmEmbed] }).catch(() => { });
            }
        } else {
            remainingRoles.push(item);
        }
    }

    if (changed) {
        guildDb.tempUserRoles = remainingRoles;
    }
    return changed;
}

module.exports = {
    formatCleanMarketDuration,
    splitMarketRoles,
    getMarketRoleSelectEmoji,
    buildMarketView,
    buildPublicMarketPayload,
    syncPublicMarketShowcase,
    buildMarketPurchaseConfirm,
    executeMarketRolePurchase,
    processExpiredTempRoles
};
