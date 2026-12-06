const {
    EmbedBuilder,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    StringSelectMenuBuilder,
    AttachmentBuilder
} = require('discord.js');
const { formatDurationLabel, formatMarketBonusLabel } = require('../config');
const { ensureGuildDB, saveDB } = require('../db');
const { renderMarketHeaderBannerPNG } = require('../../marketBanner');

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
        new ButtonBuilder().setCustomId('btn_open_market_view').setLabel('Yenile').setStyle(ButtonStyle.Secondary),
        new ButtonBuilder().setCustomId('btn_profile_how_it_works').setLabel('Nasıl Papel Kazanılır?').setStyle(ButtonStyle.Primary),
        new ButtonBuilder().setCustomId('btn_market_buy_lottery').setLabel(hasTicket ? 'Biletim: #' + ticketNo : '🎟️ Piyango Bileti Al (100 Papel)').setStyle(hasTicket ? ButtonStyle.Secondary : ButtonStyle.Danger).setDisabled(hasTicket)
    ));

    return { embeds: [embed], components, ephemeral: true };
}

function buildPublicMarketAisles(guild, guildDb) {
    const { boostRoles, permanentRoles } = splitMarketRoles(guildDb.marketRoles);
    const piyangoKatilimci = Object.keys(guildDb.piyango?.biletler || {}).length;
    const piyangoHavuz = 500000 + (piyangoKatilimci * 100);

    // 1. MESAJ: Tam Genişlik (Embedsiz) Neon Mağaza Bannerı
    const bannerBuf = renderMarketHeaderBannerPNG({
        guildName: guild.name,
        piyangoHavuz,
        piyangoKatilimci,
        boostCount: boostRoles.length,
        permanentCount: permanentRoles.length
    });
    const bannerPayload = {
        content: '',
        embeds: [],
        components: [],
        attachments: [],
        files: [new AttachmentBuilder(bannerBuf, { name: 'martians-market-banner.png' })]
    };

    // 2. MESAJ: ⚡ Güçlendirici & Süreli Boost Reyonu
    let boostPayload = null;
    if (boostRoles.length > 0) {
        const boostOptions = [];
        const boostLines = boostRoles.map((item) => {
            const role = guild.roles.cache.get(item.roleId);
            const rName = role ? role.name : 'Silinmiş Rol';
            const cleanDur = formatCleanMarketDuration(item.durationDays);
            const bonusLabel = formatMarketBonusLabel(item);
            const descParts = [`${item.price.toLocaleString('tr-TR')} Papel`, cleanDur];
            if (bonusLabel) descParts.push(bonusLabel);

            boostOptions.push({
                label: `${rName} (${cleanDur})`.slice(0, 100),
                description: descParts.join(' • ').slice(0, 100),
                value: item.roleId,
                emoji: getMarketRoleSelectEmoji(item)
            });

            const bonusPart = bonusLabel ? ` — **${bonusLabel}**` : '';
            return `> <@&${item.roleId}>${bonusPart}\n> 💰 \`${item.price.toLocaleString('tr-TR')} Papel\`  •  ⏳ **${cleanDur}**`;
        }).join('\n\n');

        const boostEmbed = new EmbedBuilder()
            .setColor(0xF59E0B)
            .setDescription(
                `### ⚡ Güçlendirici & Süreli Boost Reyonu\n` +
                `*Aktif olduğu süre boyunca XP, Papel ve \`/gunluk\` kazancını katlayan özel süreli roller.*\n\n` +
                `${boostLines}`
            )
            .setFooter({ text: 'Süreli roller süresi dolduğunda otomatik kaldırılır • Profil kartında aktif boost rozeti görünür' });

        boostPayload = {
            content: '',
            embeds: [boostEmbed],
            files: [],
            attachments: [],
            components: [
                new ActionRowBuilder().addComponents(
                    new StringSelectMenuBuilder()
                        .setCustomId('user_buy_market_boost')
                        .setPlaceholder('⚡ Bir Boost rolü seç ve satın alma onayını aç...')
                        .addOptions(boostOptions.slice(0, 25))
                )
            ]
        };
    }

    // 3. MESAJ: 👑 Kalıcı Özel Roller & 🎟️ 2027 Piyango Reyonu
    const permOptions = [];
    let permSection = '> ⚠️ *Şu anda satışta olan kalıcı bir rol bulunmuyor.*';
    if (permanentRoles.length > 0) {
        permSection = permanentRoles.map((item) => {
            const role = guild.roles.cache.get(item.roleId);
            const rName = role ? role.name : 'Silinmiş Rol';

            permOptions.push({
                label: rName.slice(0, 100),
                description: `${item.price.toLocaleString('tr-TR')} Papel • Kalıcı (Ömür Boyu)`.slice(0, 100),
                value: item.roleId,
                emoji: '👑'
            });

            return `> <@&${item.roleId}> — 💰 \`${item.price.toLocaleString('tr-TR')} Papel\`  •  ♾️ **Kalıcı**`;
        }).join('\n');
    }

    const mainEmbed = new EmbedBuilder()
        .setColor(0x5865F2)
        .setDescription(
            `### 👑 Kalıcı Özel Roller Reyonu\n` +
            `*Bir kez aldığında ömür boyu profilinde kalacak özel sunucu rolleri.*\n\n` +
            `${permSection}\n\n` +
            `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n` +
            `### 🎟️ 2027 Yılbaşı Özel — Milli Piyango\n` +
            `> 🎫 **Bilet Fiyatı:** \`100 Papel\` *(Kişi başı 1 bilet)*\n` +
            `> 🏆 **Canlı İkramiye Havuzu:** \`${piyangoHavuz.toLocaleString('tr-TR')} Papel\` *(500.000 Temel + ${piyangoKatilimci} Katılımcı)*`
        )
        .setFooter({ text: 'Bakiyeni ve PNG profil kartını görmek için Profilim butonuna tıkla • Memur Hüsnü', iconURL: guild.iconURL({ dynamic: true }) || undefined })
        .setTimestamp();

    const mainComponents = [];
    if (permOptions.length > 0) {
        mainComponents.push(new ActionRowBuilder().addComponents(
            new StringSelectMenuBuilder()
                .setCustomId('user_buy_market_perm')
                .setPlaceholder('👑 Bir Kalıcı rol seç ve satın alma onayını aç...')
                .addOptions(permOptions.slice(0, 25))
        ));
    }
    mainComponents.push(new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId('btn_market_my_profile').setLabel('Profilim').setEmoji('👤').setStyle(ButtonStyle.Success),
        new ButtonBuilder().setCustomId('btn_public_market_buy_lottery').setLabel('Piyango Bileti Al (100 Papel)').setEmoji('🎟️').setStyle(ButtonStyle.Danger),
        new ButtonBuilder().setCustomId('btn_profile_how_it_works').setLabel('Nasıl Papel Kazanılır?').setEmoji('ℹ️').setStyle(ButtonStyle.Primary)
    ));

    const mainPayload = {
        content: '',
        embeds: [mainEmbed],
        files: [],
        attachments: [],
        components: mainComponents
    };

    return { bannerPayload, boostPayload, mainPayload };
}

async function syncPublicMarketShowcase(guild, db, logFn = () => { }) {
    if (!guild || !db) return;
    ensureGuildDB(db, guild.id);
    const chId = db[guild.id].marketShowcaseChannelId;
    if (!chId) return;

    const channel = guild.channels.cache.get(chId) || await guild.channels.fetch(chId).catch(() => null);
    if (!channel || !channel.isTextBased()) return;

    const { bannerPayload, boostPayload, mainPayload } = buildPublicMarketAisles(guild, db[guild.id]);
    const saved = db[guild.id].marketShowcaseMessages || null;

    // Eski tek-mesaj sisteminden 3-reyonlu sisteme geçerken eski tek mesajı temizle
    const legacyId = db[guild.id].marketShowcaseMessageId;
    if (legacyId && (!saved || ![saved.bannerId, saved.boostId, saved.mainId].includes(legacyId))) {
        const oldMsg = await channel.messages.fetch(legacyId).catch(() => null);
        if (oldMsg) await oldMsg.delete().catch(() => { });
        delete db[guild.id].marketShowcaseMessageId;
    }

    if (saved && saved.bannerId && saved.mainId) {
        const bannerMsg = await channel.messages.fetch(saved.bannerId).catch(() => null);
        const mainMsg = await channel.messages.fetch(saved.mainId).catch(() => null);
        const boostMsg = saved.boostId ? await channel.messages.fetch(saved.boostId).catch(() => null) : null;

        const boostStateMatches = (Boolean(boostPayload) === Boolean(boostMsg));
        if (bannerMsg && mainMsg && boostStateMatches) {
            await bannerMsg.edit(bannerPayload).catch(() => { });
            if (boostPayload && boostMsg) {
                await boostMsg.edit(boostPayload).catch(() => { });
            }
            await mainMsg.edit(mainPayload).catch(() => { });
            return;
        }

        if (bannerMsg) await bannerMsg.delete().catch(() => { });
        if (boostMsg) await boostMsg.delete().catch(() => { });
        if (mainMsg) await mainMsg.delete().catch(() => { });
    }

    try {
        const sentBanner = await channel.send(bannerPayload);
        let sentBoost = null;
        if (boostPayload) {
            sentBoost = await channel.send(boostPayload);
        }
        const sentMain = await channel.send(mainPayload);

        db[guild.id].marketShowcaseMessages = {
            bannerId: sentBanner.id,
            boostId: sentBoost ? sentBoost.id : null,
            mainId: sentMain.id
        };
        saveDB(db);
        logFn(`🏪 [MARKET VİTRİNİ]: #${channel.name} kanalına 3 reyonlu butik market vitrini kuruldu.`);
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

    const uData = (guildDb.users && guildDb.users[user.id]) || {};
    const currentPapel = uData.papel || 0;

    if (currentPapel < item.price) {
        return {
            error: `❌ Yetersiz bakiye! Bu rolü satın almak için **${item.price.toLocaleString('tr-TR')} Papel** gerekiyor. Mevcut bakiyeniz: **${currentPapel.toLocaleString('tr-TR')} Papel** *(+${(item.price - currentPapel).toLocaleString('tr-TR')} Papel daha lazım)*.`
        };
    }

    const roleObj = guild.roles.cache.get(targetRoleId);
    const embedColor = (roleObj && roleObj.color) ? roleObj.color : 0xF59E0B;
    const isTemp = item.durationDays && item.durationDays > 0;
    const cleanDur = formatCleanMarketDuration(item.durationDays);
    const bonusLbl = formatMarketBonusLabel(item);
    const remainingPapel = currentPapel - item.price;

    const lines = [
        `> 🎭 **Seçilen Rol:** <@&${targetRoleId}>`,
        `> 💰 **Fiyat:** \`${item.price.toLocaleString('tr-TR')} Papel\``,
        `> ⏱️ **Kullanım Süresi:** ${isTemp ? `⏳ **${cleanDur}** *(Süre bitince otomatik kaldırılır)*` : '♾️ **Kalıcı (Ömür Boyu)**'}`
    ];
    if (bonusLbl) {
        lines.push(`> ✨ **Aktif Özellik:** **${bonusLbl}**`);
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
            .setLabel(`Onayla ve Satın Al (${item.price.toLocaleString('tr-TR')} Papel)`)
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

    if (uData.papel < item.price) {
        return interaction.update({
            content: `❌ Yetersiz bakiye! Bu rolü satın almak için **${item.price.toLocaleString('tr-TR')} Papel** gerekiyor. Mevcut bakiyeniz: **${uData.papel.toLocaleString('tr-TR')} Papel**.`,
            embeds: [],
            components: []
        }).catch(() => { });
    }

    uData.papel -= item.price;
    uData.spentPapel += item.price;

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

        return interaction.update({
            content: `🎉 Tebrikler! **${item.price.toLocaleString('tr-TR')} Papel** karşılığında <@&${targetRoleId}> rolünü başarıyla satın aldınız!${durText}${bonusText}\n💵 Kalan Bakiyeniz: **${uData.papel.toLocaleString('tr-TR')} Papel**`,
            embeds: [],
            components: []
        }).catch(() => { });
    } catch (err) {
        // Rol verilemezse bakiyeyi ve süreli kaydı eksiksiz iade et
        uData.papel += item.price;
        uData.spentPapel -= item.price;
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
    buildPublicMarketAisles,
    syncPublicMarketShowcase,
    buildMarketPurchaseConfirm,
    executeMarketRolePurchase,
    processExpiredTempRoles
};
