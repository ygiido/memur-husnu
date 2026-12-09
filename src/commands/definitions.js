const { PermissionsBitField, ChannelType } = require('discord.js');

function getSlashCommands() {
    return [
        {
            name: 'panel',
            description: 'Sunucu sistem ayarları, log kanalları ve ticket kurulum kontrol panelini açar (Sadece Yöneticiler).',
            default_member_permissions: PermissionsBitField.Flags.Administrator.toString()
        },
        {
            name: 'yaz',
            description: 'Bot üzerinden bulunduğunuz kanala mesaj veya duyuru gönderir (Sadece Yöneticiler).',
            default_member_permissions: PermissionsBitField.Flags.Administrator.toString(),
            options: [
                { name: 'mesaj', type: 3, description: 'Botun kanala yazacağı metin', required: true }
            ]
        },
        {
            name: 'ses-paneli',
            description: 'Üyelerin "Oda Oluştur" butonuyla özel ses odası açacağı paneli kanala gönderir (Sadece Yöneticiler).',
            default_member_permissions: PermissionsBitField.Flags.Administrator.toString(),
            options: [
                {
                    name: 'kanal',
                    type: 7,
                    description: 'Panelin gönderileceği metin kanalı (Boş bırakılırsa bulunduğunuz kanal)',
                    channel_types: [ChannelType.GuildText, ChannelType.GuildAnnouncement],
                    required: false
                }
            ]
        },
        {
            name: 'oda-paneli',
            description: 'Üyelerin "Oda Oluştur" butonuyla özel ses odası açacağı paneli kanala gönderir (Sadece Yöneticiler).',
            default_member_permissions: PermissionsBitField.Flags.Administrator.toString(),
            options: [
                {
                    name: 'kanal',
                    type: 7,
                    description: 'Panelin gönderileceği metin kanalı (Boş bırakılırsa bulunduğunuz kanal)',
                    channel_types: [ChannelType.GuildText, ChannelType.GuildAnnouncement],
                    required: false
                }
            ]
        },
        {
            name: 'uyar',
            description: 'Kullanıcıya resmi moderasyon uyarısı verir (3 uyarıda 30dk ceza uygulanır).',
            options: [
                { name: 'kullanici', type: 6, description: 'Uyarılacak kullanıcıyı seçin', required: true },
                { name: 'sebep', type: 3, description: 'Uyarı sebebini yazın (Logda görünür)', required: true }
            ]
        },
        {
            name: 'sustur',
            description: 'Kullanıcıyı rol vermeden sadece Discord zaman aşımıyla (timeout) susturur.',
            options: [
                { name: 'kullanici', type: 6, description: 'Susturulacak kullanıcıyı seçin', required: true },
                { name: 'sure', type: 4, description: 'Susturma süresi miktarını girin (Sayı)', required: true },
                {
                    name: 'birim', type: 3, description: 'Sürenin zaman birimini seçin', required: true, choices: [
                        { name: 'Saniye', value: 'saniye' },
                        { name: 'Dakika', value: 'dakika' },
                        { name: 'Saat', value: 'saat' },
                        { name: 'Gün', value: 'gun' }
                    ]
                },
                { name: 'sebep', type: 3, description: 'Susturma sebebini yazın (Logda görünür)', required: true }
            ]
        },
        {
            name: 'kick',
            description: 'Kullanıcıyı sunucudan atar (Üst Yönetim).',
            options: [
                { name: 'kullanici', type: 6, description: 'Sunucudan atılacak kullanıcıyı seçin', required: true },
                { name: 'sebep', type: 3, description: 'Atılma sebebini yazın (Logda görünür)', required: true }
            ]
        },
        {
            name: 'ban',
            description: 'Kullanıcıyı sunucudan kalıcı olarak yasaklar (Üst Yönetim).',
            options: [
                { name: 'kullanici', type: 6, description: 'Yasaklanacak kullanıcıyı seçin', required: true },
                { name: 'sebep', type: 3, description: 'Yasaklama sebebini yazın (Logda görünür)', required: true },
                {
                    name: 'mesaj_sil', type: 4, description: 'Geçmiş mesajlarını silme süresi', required: false, choices: [
                        { name: 'Mesajları Silme', value: 0 },
                        { name: 'Son 1 Günlük Mesajları Sil', value: 86400 },
                        { name: 'Son 7 Günlük Mesajları Sil', value: 604800 }
                    ]
                }
            ]
        },
        {
            name: 'unban',
            description: 'Kullanıcının sunucu yasağını kaldırır (Üst Yönetim).',
            options: [
                { name: 'kullanici_id', type: 3, description: 'Yasağı kaldırılacak kullanıcının Discord ID\'si', required: true },
                { name: 'sebep', type: 3, description: 'Yasağın kaldırılma sebebi (Logda görünür)', required: false }
            ]
        },
        {
            name: 'rol-ver',
            description: 'Kullanıcıya tekli veya çoklu rol verir (Üst Yönetim & Yetkili Alımı).',
            options: [
                { name: 'kullanici', type: 6, description: 'Rol verilecek kullanıcıyı seçin', required: true },
                { name: 'rol', type: 8, description: 'Hemen verilmek istenen tek bir rol (İsteğe bağlı, boş bırakırsanız çoklu menü açılır)', required: false }
            ]
        },
        {
            name: 'rol-al',
            description: 'Kullanıcıdan tekli veya çoklu rol alır (Üst Yönetim & Rol Düzenleme).',
            options: [
                { name: 'kullanici', type: 6, description: 'Rolü alınacak kullanıcıyı seçin', required: true },
                { name: 'rol', type: 8, description: 'Hemen alınmak istenen tek bir rol (İsteğe bağlı, boş bırakırsanız çoklu menü açılır)', required: false }
            ]
        },
        {
            name: 'hapis',
            description: 'Kullanıcıyı belirtilen süre ve sebeple cezalıya (hapis) atar.',
            options: [
                { name: 'kullanici', type: 6, description: 'Cezalandırılacak kullanıcıyı seçin', required: true },
                { name: 'sure', type: 4, description: 'Ceza süresi miktarını girin (Sayı)', required: true },
                {
                    name: 'birim', type: 3, description: 'Ceza süresinin zaman birimini seçin', required: true, choices: [
                        { name: 'Saniye', value: 'saniye' },
                        { name: 'Dakika', value: 'dakika' },
                        { name: 'Saat', value: 'saat' },
                        { name: 'Gün', value: 'gun' }
                    ]
                },
                { name: 'sebep', type: 3, description: 'Cezalandırma sebebini yazın (Logda görünür)', required: true }
            ]
        },
        {
            name: 'af',
            description: 'Seçilen kullanıcının veya tüm sunucunun ceza ve sicil kaydını temizler.',
            options: [
                { name: 'kullanici', type: 6, description: 'Affedilecek kullanıcı (Boş bırakılırsa sadece Yöneticiler için genel af uygular)', required: false }
            ]
        },
        {
            name: 'sil',
            description: 'Bulunduğunuz kanaldaki mesajları belirtilen miktarda toplu olarak siler.',
            options: [
                { name: 'miktar', type: 4, description: 'Silinecek mesaj sayısı (1 ile 100 arasında bir sayı girin)', required: true }
            ]
        },
        {
            name: 'durum',
            description: 'Botun profilde görünen durum mesajını düzenler (Sadece Yöneticiler).',
            default_member_permissions: PermissionsBitField.Flags.Administrator.toString(),
            options: [
                { name: 'mesaj', type: 3, description: 'Botun durumunda görünecek metin (Sıfırlamak için boş bırakın)', required: false }
            ]
        },
        {
            name: 'rank',
            description: 'Seviyenizi, XP durumunuzu ve Papel bakiyenizi PNG kart olarak gösterir.',
            options: [
                { name: 'kullanici', type: 6, description: 'Profili incelenecek kullanıcı (Varsayılan: Siz)', required: false }
            ]
        },
        {
            name: 'profil',
            description: 'Özel tasarım PNG profil kartınızı, seviyenizi ve Papel bakiyenizi görüntüler.',
            options: [
                { name: 'kullanici', type: 6, description: 'Profili incelenecek kullanıcı (Varsayılan: Siz)', required: false }
            ]
        },
        {
            name: 'market',
            description: 'Sunucu Papel marketini ve satın alınabilir ayrıcalıkları listeler.'
        },
        {
            name: 'gunluk',
            description: '24 saatlik günlük rastgele 5-15 Papel ödülünüzü toplar.'
        },
        {
            name: 'yazitura',
            description: 'Papel ile yazı-tura oynayın.',
            options: [
                { name: 'miktar', type: 4, description: 'Bahse gireceğiniz Papel miktarı', required: true },
                {
                    name: 'secim', type: 3, description: 'Tahmininiz', required: true, choices: [
                        { name: 'Yazı', value: 'yazi' },
                        { name: 'Tura', value: 'tura' },
                        { name: 'Dik (%2 Şans - 25x Kazanç!)', value: 'dik' }
                    ]
                }
            ]
        },
        {
            name: 'slot',
            description: 'Papel ile slot makinesini çevirin.',
            options: [
                { name: 'miktar', type: 4, description: 'Bahse gireceğiniz Papel miktarı', required: true }
            ]
        },
        {
            name: 'blackjack',
            description: 'Krupiyeye (bot) karşı Papel bahsiyle Blackjack (21) oynarsınız.',
            options: [
                { name: 'miktar', type: 4, description: 'Bahse gireceğiniz Papel miktarı', required: true }
            ]
        },
        {
            name: 'bj',
            description: 'Blackjack (21) hızlı başlatma komutu.',
            options: [
                { name: 'miktar', type: 4, description: 'Bahse gireceğiniz Papel miktarı', required: true }
            ]
        },
        {
            name: 'papel-ver',
            description: 'Belirtilen kullanıcıya Papel hediye eder (Sadece Yöneticiler).',
            default_member_permissions: PermissionsBitField.Flags.Administrator.toString(),
            options: [
                { name: 'kullanici', type: 6, description: 'Papel verilecek üye', required: true },
                { name: 'miktar', type: 4, description: 'Verilecek Papel miktarı', required: true }
            ]
        },
        {
            name: 'papel-al',
            description: 'Belirtilen kullanıcıdan Papel keser (Sadece Yöneticiler).',
            default_member_permissions: PermissionsBitField.Flags.Administrator.toString(),
            options: [
                { name: 'kullanici', type: 6, description: 'Papel kesilecek üye', required: true },
                { name: 'miktar', type: 4, description: 'Kesilecek Papel miktarı', required: true }
            ]
        },
        {
            name: 'radyo',
            description: 'Ses odasında 7/24 kesintisiz canlı Türkçe radyo istasyonlarını dinleyin.',
            options: [
                {
                    name: 'islem',
                    type: 3,
                    description: 'İşlem seçin (Boş bırakırsanız radyo menüsü açılır)',
                    required: false,
                    choices: [
                        { name: 'Radyo Menüsünü Aç', value: 'menu' },
                        { name: 'Radyoyu Kapat / Ayrıl', value: 'kapat' }
                    ]
                }
            ]
        },
        {
            name: 'siralama',
            description: 'Sunucu içi XP Seviye ve Papel Cüzdan liderlik sıralamasını görüntüler (Butonlu geçiş).'
        },
        {
            name: 'top',
            description: 'Sunucu içi XP Seviye ve Papel Cüzdan liderlik sıralamasını görüntüler (Butonlu geçiş).'
        },
        {
            name: 'top-invite',
            description: 'Sunucudaki en çok davet yapan üyelerin sıralamasını listeler (Sadece Yöneticiler).',
            default_member_permissions: PermissionsBitField.Flags.Administrator.toString(),
            options: [
                {
                    name: 'zaman',
                    type: 3,
                    description: 'Hangi zaman aralığındaki davetleri görmek istersiniz?',
                    required: false,
                    choices: [
                        { name: 'Son 1 Gün (24 Saat)', value: 'day' },
                        { name: 'Son 1 Hafta (7 Gün)', value: 'week' },
                        { name: 'Son 1 Ay (30 Gün)', value: 'month' },
                        { name: 'Tüm Zamanlar', value: 'all' }
                    ]
                }
            ]
        },
        {
            name: 'cekilis',
            description: 'Sunucu çekiliş oluşturma ve yönetim komutları.',
            default_member_permissions: PermissionsBitField.Flags.Administrator.toString(),
            options: [
                {
                    name: 'baslat',
                    description: 'Hızlı bir çekiliş başlatır.',
                    type: 1,
                    options: [
                        { name: 'odul', type: 3, description: 'Çekiliş ödülü (Örn: 1 Aylık Nitro veya 100.000 Papel)', required: true },
                        { name: 'sure', type: 3, description: 'Çekiliş süresi (Örn: 10m, 2h, 1d, 3d)', required: true },
                        { name: 'kazanan', type: 4, description: 'Kazanan sayısı (Varsayılan: 1)', required: false },
                        { name: 'kanal', type: 7, description: 'Çekilişin yapılacağı kanal (Varsayılan: Bu kanal)', required: false },
                        { name: 'rol_sarti', type: 8, description: 'Katılım için gereken rol', required: false },
                        { name: 'seviye_sarti', type: 4, description: 'Katılım için gereken minimum seviye (1-7)', required: false }
                    ]
                },
                {
                    name: 'bitir',
                    description: 'Devam eden bir çekilişi süreyi beklemeden hemen sonuçlandırır.',
                    type: 1,
                    options: [
                        { name: 'mesaj_id', type: 3, description: 'Çekiliş mesajının ID\'si', required: true }
                    ]
                },
                {
                    name: 'reroll',
                    description: 'Biten bir çekiliş için yeni kazanan(lar) belirler.',
                    type: 1,
                    options: [
                        { name: 'mesaj_id', type: 3, description: 'Çekiliş mesajının ID\'si', required: true }
                    ]
                },
                {
                    name: 'iptal',
                    description: 'Devam eden bir çekilişi iptal eder.',
                    type: 1,
                    options: [
                        { name: 'mesaj_id', type: 3, description: 'Çekiliş mesajının ID\'si', required: true }
                    ]
                },
                {
                    name: 'liste',
                    description: 'Sunucudaki aktif çekilişleri listeler.',
                    type: 1
                }
            ]
        },
        {
            name: 'butonrol',
            description: 'Buton rol paneli oluşturma ve yönetim komutları.',
            default_member_permissions: PermissionsBitField.Flags.Administrator.toString(),
            options: [
                {
                    name: 'kur',
                    description: 'Rol etiketleyerek butonlu rol alma paneli oluşturur.',
                    type: 1,
                    options: [
                        { name: 'kanal', type: 7, description: 'Panelin gönderileceği metin veya duyuru kanalı', required: true },
                        { name: 'rol1', type: 8, description: '1. Rol (@Rol etiketleyin)', required: true },
                        { name: 'rol2', type: 8, description: '2. Rol (@Rol etiketleyin)', required: false },
                        { name: 'rol3', type: 8, description: '3. Rol (@Rol etiketleyin)', required: false },
                        { name: 'rol4', type: 8, description: '4. Rol (@Rol etiketleyin)', required: false },
                        { name: 'rol5', type: 8, description: '5. Rol (@Rol etiketleyin)', required: false },
                        { name: 'rol6', type: 8, description: '6. Rol (@Rol etiketleyin)', required: false },
                        { name: 'rol7', type: 8, description: '7. Rol (@Rol etiketleyin)', required: false },
                        { name: 'rol8', type: 8, description: '8. Rol (@Rol etiketleyin)', required: false },
                        { name: 'rol9', type: 8, description: '9. Rol (@Rol etiketleyin)', required: false },
                        { name: 'rol10', type: 8, description: '10. Rol (@Rol etiketleyin)', required: false },
                        { name: 'baslik', type: 3, description: 'Panel kutusunun başlığı (İsteğe bağlı)', required: false },
                        { name: 'aciklama', type: 3, description: 'Panel kutusunun açıklama yazısı (İsteğe bağlı)', required: false },
                        {
                            name: 'panel_rengi', type: 3, description: 'Panel kutusunun rengi (İsteğe bağlı)', required: false,
                            choices: [
                                { name: 'Mavi', value: 'mavi' },
                                { name: 'Yeşil', value: 'yesil' },
                                { name: 'Kırmızı', value: 'kirmizi' },
                                { name: 'Sarı', value: 'sari' },
                                { name: 'Mor', value: 'mor' },
                                { name: 'Siyah', value: 'siyah' }
                            ]
                        }
                    ]
                },
                {
                    name: 'ekle',
                    description: 'Var olan bir buton rol paneline yeni bir rol butonu ekler.',
                    type: 1,
                    options: [
                        { name: 'mesaj_id', type: 3, description: 'Panelin mesaj ID\'si', required: true },
                        { name: 'rol', type: 8, description: 'Eklenecek rol (@Rol etiketleyin)', required: true },
                        { name: 'buton_yazisi', type: 3, description: 'Buton üzerinde yazacak metin', required: false },
                        {
                            name: 'renk', type: 3, description: 'Buton rengi', required: false,
                            choices: [
                                { name: 'Mavi', value: 'mavi' },
                                { name: 'Yeşil', value: 'yesil' },
                                { name: 'Kırmızı', value: 'kirmizi' },
                                { name: 'Gri', value: 'gri' }
                            ]
                        }
                    ]
                },
                {
                    name: 'sil',
                    description: 'Bir buton rol panelini kanaldan ve sistemden siler.',
                    type: 1,
                    options: [
                        { name: 'mesaj_id', type: 3, description: 'Silinecek panelin mesaj ID\'si', required: true }
                    ]
                },
                {
                    name: 'liste',
                    description: 'Sunucudaki kurulu buton rol panellerini listeler.',
                    type: 1
                }
            ]
        },
        {
            name: 'agac',
            description: 'Sunucunun Yılbaşı Ağacını geliştirir ve XP kazandırır (8 saatte bir).'
        },
        {
            name: 'kartopu',
            description: 'Bir kullanıcıya kartopu fırlatır (1 saatte bir).',
            options: [
                { name: 'kullanici', type: 6, description: 'Kartopu fırlatılacak kullanıcıyı seçin', required: true }
            ]
        },
        {
            name: 'yilin-enleri',
            description: 'Sunucunun mesaj, ses, seviye ve ekonomi liderlerini açıklar (Sadece Yöneticiler).',
            default_member_permissions: PermissionsBitField.Flags.Administrator.toString()
        },
        {
            name: 'piyango',
            description: 'Yılbaşı piyango bileti satın alma, görüntüleme ve çekiliş sistemi.',
            options: [
                {
                    name: 'islem',
                    type: 3,
                    description: 'Yapılacak işlemi seçin',
                    required: true,
                    choices: [
                        { name: 'Bilet Satın Al (100 Papel - Kişi Başı 1 Bilet)', value: 'al' },
                        { name: 'Biletimi Görüntüle', value: 'bilet' },
                        { name: 'Katılımcı ve Bilet Durumu', value: 'liste' },
                        { name: 'Piyango Çekilişini Yap (Sadece Yöneticiler)', value: 'cek' }
                    ]
                }
            ]
        },
        {
            name: 'etkinlik-paneli',
            description: 'Kış temalı eğlence buton rolü panelini kanala gönderir (Sadece Yöneticiler).',
            default_member_permissions: PermissionsBitField.Flags.Administrator.toString(),
            options: [
                { name: 'kanal', type: 7, description: 'Panelin gönderileceği metin kanalı (Boş bırakılırsa bulunduğunuz kanal)', required: false }
            ]
        },
        {
            name: 'hatira-rolu-ver',
            description: 'Etkinlik buton rollerini alan tüm katılımcılara Hatıra Rolü tanımlar (Sadece Yöneticiler).',
            default_member_permissions: PermissionsBitField.Flags.Administrator.toString(),
            options: [
                { name: 'rol', type: 8, description: 'Tüm katılımcılara dağıtılacak Hatıra Rolü', required: true }
            ]
        },
        {
            name: 'oneri',
            description: 'Sunucu için yeni bir öneri gönderir (Açılan pencereye yazabilirsiniz).'
        },
        {
            name: 'lonca',
            description: 'Albion Guild loncasına üye alır veya çıkarır (Sadece Lonca Liderleri).',
            options: [
                {
                    name: 'al',
                    type: 1,
                    description: 'Etiketlenen kişi veya kişilere Albion Guild rolünü verir.',
                    options: [
                        {
                            name: 'uyeler',
                            type: 3,
                            description: 'Lonca rolü verilecek kişi veya kişiler (Örn: @Ahmet @Mehmet)',
                            required: true
                        }
                    ]
                },
                {
                    name: 'cikart',
                    type: 1,
                    description: 'Etiketlenen kişi veya kişilerden Albion Guild rolünü alır.',
                    options: [
                        {
                            name: 'uyeler',
                            type: 3,
                            description: 'Lonca rolü alınacak kişi veya kişiler (Örn: @Ahmet @Mehmet)',
                            required: true
                        }
                    ]
                }
            ]
        }
    ];
}

module.exports = { getSlashCommands };
