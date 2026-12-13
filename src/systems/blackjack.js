const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const { saveDB } = require('../db');
const { applyCommunityGamePerk } = require('./themes');

const activeBlackjackGames = new Map();

const BJ_SUITS = ['♠️', '♥️', '♦️', '♣️'];
const BJ_VALUES = [
    { name: '2', val: 2 },
    { name: '3', val: 3 },
    { name: '4', val: 4 },
    { name: '5', val: 5 },
    { name: '6', val: 6 },
    { name: '7', val: 7 },
    { name: '8', val: 8 },
    { name: '9', val: 9 },
    { name: '10', val: 10 },
    { name: 'J', val: 10 },
    { name: 'Q', val: 10 },
    { name: 'K', val: 10 },
    { name: 'A', val: 11 }
];

function createBlackjackDeck() {
    const deck = [];
    for (const suit of BJ_SUITS) {
        for (const v of BJ_VALUES) {
            deck.push({ suit, name: v.name, val: v.val, label: `${suit} ${v.name}` });
        }
    }
    for (let i = deck.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [deck[i], deck[j]] = [deck[j], deck[i]];
    }
    return deck;
}

function calculateHand(cards) {
    let sum = 0;
    let aceCount = 0;
    for (const c of cards) {
        sum += c.val;
        if (c.name === 'A') aceCount++;
    }
    while (sum > 21 && aceCount > 0) {
        sum -= 10;
        aceCount--;
    }
    return sum;
}

function formatBlackjackHand(cards, hideSecond = false) {
    if (hideSecond) {
        return `\`${cards[0].label}\` \`🂠 [Gizli Kart]\``;
    }
    return cards.map(c => `\`${c.label}\``).join(' ');
}

function buildBlackjackEmbed(game, statusText, isEnded = false, color = 0x5865F2) {
    const pTotal = calculateHand(game.playerCards);
    const dTotal = isEnded ? calculateHand(game.dealerCards) : null;
    const dHandStr = formatBlackjackHand(game.dealerCards, !isEnded);

    const embed = new EmbedBuilder()
        .setTitle('🃏 Blackjack (21) Masası')
        .setColor(color)
        .addFields(
            {
                name: `🤖 Krupiye (Bot) ${isEnded ? `[${dTotal}]` : ''}`,
                value: dHandStr,
                inline: false
            },
            {
                name: `👤 ${game.userTag} [${pTotal}]`,
                value: formatBlackjackHand(game.playerCards),
                inline: false
            }
        )
        .setFooter({ text: `Bahis: ${game.bet.toLocaleString('tr-TR')} Papel • Memur Hüsnü Casino` })
        .setTimestamp();

    if (statusText) {
        embed.setDescription(statusText);
    }
    return embed;
}

function buildBlackjackButtons(canDouble = false) {
    const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId('btn_bj_hit')
            .setLabel('Kart Çek (Hit)')
            .setEmoji('🃏')
            .setStyle(ButtonStyle.Primary),
        new ButtonBuilder()
            .setCustomId('btn_bj_stand')
            .setLabel('Kal (Stand)')
            .setEmoji('🛑')
            .setStyle(ButtonStyle.Secondary),
        new ButtonBuilder()
            .setCustomId('btn_bj_double')
            .setLabel('İkiye Katla (2x)')
            .setEmoji('✖️')
            .setStyle(ButtonStyle.Success)
            .setDisabled(!canDouble)
    );
    return [row];
}

function resolveBlackjackDealer(game, db, guildId, uData) {
    while (calculateHand(game.dealerCards) < 17) {
        game.dealerCards.push(game.deck.pop());
    }

    const pTotal = calculateHand(game.playerCards);
    const dTotal = calculateHand(game.dealerCards);

    let statusText = '';
    let color = 0x57F287;
    if (dTotal > 21) {
        const win = game.bet * 2;
        uData.papel += win;
        const perk = applyCommunityGamePerk(uData, Boolean(game.isCommunity), 'win', game.bet);
        statusText = `🎉 **TEBRİKLER, KAZANDINIZ!**\nKrupiye 21'i aştı ve battı (${dTotal})!\n💵 Kazanç: **+${game.bet.toLocaleString('tr-TR')} Papel**${perk.note}\n💰 Güncel Bakiye: **${uData.papel.toLocaleString('tr-TR')} Papel**`;
        color = 0x57F287;
    } else if (pTotal > dTotal) {
        const win = game.bet * 2;
        uData.papel += win;
        const perk = applyCommunityGamePerk(uData, Boolean(game.isCommunity), 'win', game.bet);
        statusText = `🎉 **TEBRİKLER, KAZANDINIZ!**\nEliniz (${pTotal}) krupiyeden (${dTotal}) daha yüksek!\n💵 Kazanç: **+${game.bet.toLocaleString('tr-TR')} Papel**${perk.note}\n💰 Güncel Bakiye: **${uData.papel.toLocaleString('tr-TR')} Papel**`;
        color = 0x57F287;
    } else if (dTotal > pTotal) {
        const perk = applyCommunityGamePerk(uData, Boolean(game.isCommunity), 'loss', game.bet);
        statusText = `💀 **KAYBETTİNİZ!**\nKrupiyenin eli (${dTotal}) sizinkinden (${pTotal}) yüksek.\n💸 Kayıp: **-${game.bet.toLocaleString('tr-TR')} Papel**${perk.note}\n💰 Güncel Bakiye: **${uData.papel.toLocaleString('tr-TR')} Papel**`;
        color = 0xED4245;
    } else {
        uData.papel += game.bet;
        statusText = `🤝 **BERABERE (PUSH)!**\nPuanlar eşit (${pTotal} - ${dTotal}). Bahsiniz iade edildi.\n💰 Güncel Bakiye: **${uData.papel.toLocaleString('tr-TR')} Papel**`;
        color = 0x95A5A6;
    }

    saveDB(db);
    return { embed: buildBlackjackEmbed(game, statusText, true, color) };
}

module.exports = {
    activeBlackjackGames,
    createBlackjackDeck,
    calculateHand,
    formatBlackjackHand,
    buildBlackjackEmbed,
    buildBlackjackButtons,
    resolveBlackjackDealer
};
