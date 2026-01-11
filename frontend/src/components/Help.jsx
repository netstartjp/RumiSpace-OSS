import React, { useState, useMemo, useEffect } from 'react';
import {
    Container, Typography, Box, TextField, Accordion, AccordionSummary,
    AccordionDetails, Paper, InputAdornment, Stack, Button
} from '@mui/material';
import {
    ExpandMore as ExpandMoreIcon,
    Search as SearchIcon,
    HelpOutline as HelpIcon,
    Security as SecurityIcon,
    Create as CreateIcon,
    Forum as ForumIcon,
    AutoAwesome as FeatureIcon,
    PrivacyTip as PrivacyIcon,
    ArtTrack as PortfolioIcon,
    Public as PlanetIcon,
    TouchApp as InteractionIcon,
    SmartToy as RobotIcon
} from '@mui/icons-material';
import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router-dom';
import MarkdownRenderer from './MarkdownRenderer';

const Help = () => {
    const { t } = useTranslation();
    const location = useLocation();
    const [searchQuery, setSearchQuery] = useState('');
    const [expandedKey, setExpandedKey] = useState(null);

    const helpData = useMemo(() => [
        {
            category: t('Rumi Space Guide'),
            icon: 'planet',
            items: [
                {
                    title: t('What is Rumi Space?'),
                    content: `
### Rumi Spaceへようこそ
Rumi Spaceは、静寂と創造性のために設計された分散型SNSです。
数値評価（いいね数やフォロワー数）に縛られず、自分のペースで思考を綴り、作品を発表する場所です。

**コンセプト:**
- **Quiet:** 喧騒から離れた、落ち着いた空間。
- **Creative:** ドット絵、音楽、小説など、あらゆる創作活動を支援。
- **Decentralized:** Fediverse（連合）の一員として、世界中のサーバーと繋がることができます。
`
                },
                {
                    title: t('Account & Security'),
                    content: `
### パスキー (WebAuthn) による認証
Rumi Spaceは、従来のパスワードではなく「パスキー」を標準採用しています。

**メリット:**
- **フィッシング耐性:** 偽サイトでは認証が動作しません。
- **完全なパスワードレス:** 記憶する必要がなく、指紋や顔認証で一瞬でログインできます。

### 強制パスワードレスモード
「設定 > セキュリティ」から有効にできる、より強固なセキュリティ設定です。
これを有効にすると、従来のパスワードログインが一切不可能になります。
**注意:** デバイスを紛失すると復旧できなくなるため、必ず複数のデバイス（PCとスマホなど）を登録してから有効にしてください。

### スパム対策
hCaptchaや独自のボット検知アルゴリズムにより、不正なアカウント作成やスパム投稿を自動的にブロックしています。
`
                },
                {
                    title: t('Identity (Passport & Origin)'),
                    content: `
### IDパスポートと出身惑星
Rumi Spaceの住民には、独自の「デジタルパスポート」が発行されます。

- **Origin (出身惑星):** 
  あなたのユーザーIDから数理的に算出される、あなただけの故郷の星です。
- **Mission Log:** 
  これまでの投稿数（信号発信数）や、音楽・画像の内訳が記録されます。
- **パスポート画像:** 
  プロフィール画面から生成・ダウンロード可能です。他のSNSでの自己紹介カードとしても使えます。
`
                },
                {
                    title: t('Federation Domains'),
                    content: `
### 通常ドメインと連合ドメインについて
Rumi Spaceは通常利用と連合(Fediverse)でドメインが異なります。混乱を避けるため、以下のルールを覚えてください。

- **通常利用 (Web):** \`zssu.me\` と \`zspick.site\` のどちらでもアクセスできます。
- **連合 (Fediverse):** \`zspick.site\` を使用します。 \`zssu.me\` では連合しません。
- **連合の表記:** \`@ユーザーID@zspick.site\` または \`fediverseId@zspick.site\`

現在のIDも利用可能で、Fediverse用のIDを設定した場合は、そちらを連合やNostr連携に使えます。
`
                },
                {
                    title: t('SAuth (OAuth2-like)'),
                    content: `
### SAuthとは
Rumi SpaceのOAuth2互換認可サーバーで、外部クライアントがユーザー情報や投稿を取得できるようになります。

#### 対応スコープ
- \`account.read\`: プロフィールやメールなどのアカウント情報を取得
- \`posts.read\`: 自分の投稿一覧を取得

#### 一般的なフロー（ブラウザ）
1. **認可画面へ誘導（SPA）**  
   https://zssu.me/sauth/authorize?response_type=code&client_id=0123456789&redirect_uri=https%3A%2F%2Fexample.com%2Fcallback&scope=account.read%20posts.read&state=test123  
   この画面で同意すると、\`redirect_uri\` に \`code\` と \`state\` が付いて戻ってきます。  
2. **認可コードでトークン交換**  
   \`POST /api/oauth2/token\` に \`grant_type=authorization_code\` などを送信。PKCEを使用した場合は \`code_verifier\` も必要です。  
3. **アクセストークンでリソース取得**
    Authorization: Bearer <access_token> を付けて \`/api/sauth/me\` や \`/api/sauth/posts\` を呼び出せます。

#### APIでのクライアント登録と一覧
- \`POST /api/sauth/clients\` で名前・リダイレクトURIを送信すると \`client_id\` / \`client_secret\` が返る（秘密は安全に保存）。
- \`GET /api/sauth/clients\` で自分のクライアント一覧を確認。

#### 直接 \`/api/oauth2/authorize\` を呼ぶ場合
- サーバーサイドや信頼済みのネイティブクライアントから呼ぶときは、ユーザーのJWTを \`Authorization: Bearer <token>\` で送る必要があります。Tokenが付いていないと401になります。
- 戻り値は \`/sauth/authorize\` と同様に \`code\`/\`state\` を含むリダイレクト。

#### エラー例
- \`invalid_client\`: \`client_id\`/\`client_secret\` が一致しない、または未登録。  
- \`invalid_grant\`: 認可コードが期限切れ、または再利用。  
- \`invalid_scope\`: 未対応スコープ。  
- \`invalid_redirect_uri\`: 登録済みURIと異なる。  
- \`unsupported_response_type\`: \`response_type=code\` 以外を使用。

#### 運用メモ
- クライアントは \`POST /api/sauth/clients\` で都度発行し、リダイレクトURIを厳密に登録してください。  
- アクセストークンに \`expires_in\` があるため、必要に応じて再認可や再ログインを求めてください。  
- クライアント側では常に \`state\` を検証し、CSRFを防いでください。  

#### APIからの情報取得
- \`GET /api/sauth/me\`: \`account.read\` スコープ付きトークンを使って、自分のプロフィール情報を取得できます。
  \`\`\`bash
  curl -H "Authorization: Bearer <access_token>" https://zssu.me/api/sauth/me
  \`\`\`
  \`\`\`json
  {
    "id": 123,
    "username": "sample",
    "display_name": "Sample User",
    "icon_path": "/uploads/icons/sample.png",
    "bio": "こんにちは！"
  }
  \`\`\`
- \`GET /api/sauth/posts?limit=10\`: \`posts.read\` スコープがあれば、直近の投稿を取得できます。
  \`\`\`bash
  curl -H "Authorization: Bearer <access_token>" "https://zssu.me/api/sauth/posts?limit=10"
  \`\`\`
  \`\`\`json
  {
    "posts": [
      {
        "id": 456,
        "user_id": 123,
        "body": "投稿本文",
        "is_blocked": false,
        "createdAt": "2026-01-10T15:00:00.000Z"
      }
    ]
  }
  \`\`\`
  いずれもスコープのないトークンや期限切れトークンでは \`401 Unauthorized\` または \`403 Forbidden\` が返ります。
`
                }
            ]
        },
        {
            category: t('Economy & Ads'),
            icon: 'interaction-warning',
            items: [
                {
                    title: t('Earning ZSCoin'),
                    content: `
### ZSCoin (ZSC) の獲得方法
ZSCoinは、コミュニティへの貢献に対して支払われるトークンです。

1. **Mining (投稿):**
   投稿を行うと、1コインがもらえます。
   {t('Each new post always grants 1 ZSCoin regardless of the media type.')}
2. **Campaigns:** 
   「お正月キャンペーン」などのイベント期間中に条件（例：3回投稿）を満たすと、ボーナスが付与されます。
3. **Gifts:** 
   他のユーザーから応援として受け取ることができます。
`
                },
                {
                    title: t('User Ads System'),
                    content: `
### ユーザー広告システム
あなたの作品やイベントを、コミュニティ全体にアピールできます。
1日あたり **5 ZSC** を消費することで、あなたの投稿がタイムラインの上部に「Ad」として優先表示されます。

**特徴:**
- **安価で公平:** 大企業ではなく、個人のクリエイターが使いやすい価格設定です。
- **ターゲット:** Rumi Spaceを利用する感度の高いユーザーに直接届きます。
`
                },
                {
                    title: t('Passbook & Transactions'),
                    content: `
### 通帳と透明性
「ZSCoin」ページで、コインの収支履歴（通帳）を確認できます。
いつ、何によってコインが増えたのか、どのような広告に使ったのかが全て記録されます。
`
                }
            ]
        },
        {
            category: t('Creative Tools'),
            icon: 'feature',
            items: [
                {
                    title: t('Markdown & Formatting'),
                    content: `
### 高度なMarkdown記法
投稿やプロフィールではMarkdownがフルサポートされています。

- **見出し:** \`# タイトル\`
- **強調:** \`**太字**\` / \`*斜体*\`
- **リスト:** \`- 項目1\` / \`1. 番号付き\`
- **引用:** \`> 引用文\`
- **コード:** \`\`\`console.log("Hello")\`\`\`
- **リンク:** \`[表示テキスト](URL)\`

数式（KaTeX）や、複雑なレイアウトも美しくレンダリングされます。
`
                },
                {
                    title: t('ZenSky Paint'),
                    content: `
### ドット絵エディタ
ブラウザで直接32x32pxのドット絵を描けるツールです。
サイドバーの「ZenSky Paint」から起動し、描いた絵はそのまま透過PNGとして投稿できます。
作成したドット絵はポートフォリオにも自動収集され、あなたのピクセルアートギャラリーが育っていきます。
`
                },
                {
                    title: t('Media Specs & High-Res'),
                    content: `
### メディア仕様
- **画像:** 最大8K解像度、10MBまでのJPG/PNG/GIF/WebPに対応。
- **音楽:** MP3/WAV/AACなど。カバーアートと共に投稿できます。
- **画像のリンク化:** 画像投稿時にURLを設定すると、画像自体をクリック可能なリンクにできます（バナー等に最適）。
`
                }
            ]
        },
        {
            category: t('Portfolio & Archives'),
            icon: 'portfolio',
            items: [
                {
                    title: t('Curating Portfolio'),
                    content: `
### ポートフォリオ機能
気に入った自分の投稿を「★ ポートフォリオに追加」することで、プロフィール内の専用タブに展示できます。
フロー型のタイムラインとは異なり、あなたの代表作をストック型で見せるための場所です。
`
                },
                {
                    title: t('Custom Pages'),
                    content: `
### 自由なページ作成
ポートフォリオ内には、作品だけでなく自由に記述できる「ページ」を作成可能です。
5つのテンプレート（ミニマル、サイバー、マガジンなど）からデザインを選び、自己紹介、小説、活動履歴などを美しくレイアウトできます。
`
                },
                {
                    title: t('Permalinks'),
                    content: `
### 恒久的なURL
あなたのプロフィールURLは \`https://zssu.me/users/ユーザー名\` です。
ユーザー名は一度設定すると変更不可能な固有IDとなるため、このURLはリンク切れの心配なく、名刺や他のSNSに貼り付けて長く使い続けることができます。
`
                }
            ]
        },
        {
            category: t('Community & AI'),
            icon: 'interaction-info',
            items: [
                {
                    title: t('Voice Lounge'),
                    content: `
### Voice Lounge (チャット)
リアルタイム性を重視したチャットルームです。
ここでの会話はログとして永続化されず、その場にいる人々との「ライブ感」を楽しむために設計されています。
入室・退室は通知され、誰が今そこにいるかがわかります。
`
                },
                {
                    title: t('Constellations (Follows)'),
                    content: `
### 星座 (Constellations)
フォロー関係を「星座」として可視化します。
あなたがフォローしたユーザーは星となり、線で結ばれ、あなただけの星座を描きます。プロフィールページから、その美しい繋がりを眺めることができます。
`
                },
                {
                    title: t('AI Lab (Genie)'),
                    content: `
### AIアシスタント "Genie"
Rumi Spaceのガイド役となるAIです。
「ZSCoinはどうやって稼ぐ？」「パスキーの設定方法は？」など、わからないことがあれば、サイドバーの「AI Lab」でGenieに質問してください。
`
                }
            ]
        },
        {
            category: t('Data & Legal'),
            icon: 'privacy',
            items: [
                {
                    title: t('Data Export'),
                    content: `
### データの完全なコントロール
ユーザーはいつでも「設定」から全データをJSON形式でエクスポートできます。
これには、プロフィール情報、全ての投稿、画像リンク、フォロー関係などが含まれます。
プラットフォームにロックインされることなく、あなたのデータはあなたの手元に保持できます。
`
                },
                {
                    title: t('Terms & Privacy'),
                    content: `
- [利用規約](/terms): サービスの利用条件について。
- [プライバシーポリシー](/privacy): 個人情報の扱いについて。
`
                }
            ]
        }
    ], [t]);

    const filteredData = useMemo(() => {
        if (!searchQuery) return helpData;
        const query = searchQuery.toLowerCase();
        return helpData.map(cat => ({
            ...cat,
            items: cat.items.filter(item =>
                item.title.toLowerCase().includes(query) ||
                item.content.toLowerCase().includes(query)
            )
        })).filter(cat => cat.items.length > 0);
    }, [helpData, searchQuery]);

    useEffect(() => {
        if (!location.hash) return;
        const anchor = location.hash.replace('#', '');
        if (anchor === 'federation-domains') {
            setExpandedKey(anchor);
        }
    }, [location.hash]);

    return (
        <Container maxWidth="md" sx={{ py: 8 }}>
            <Box sx={{ textAlign: 'center', mb: 8 }}>
                <Typography variant="h2" sx={{ fontWeight: 900, mb: 3, letterSpacing: '-0.04em' }}>
                    {t('Help Center')}
                </Typography>
                <Typography variant="h6" color="text.secondary" sx={{ opacity: 0.7, maxWidth: 600, mx: 'auto' }}>
                    {t('Space の機能、セキュリティ、そして宇宙の歩き方について詳しく解説します。')}
                </Typography>

                <Box sx={{ mt: 5, maxWidth: 600, mx: 'auto' }}>
                    <TextField
                        fullWidth
                        variant="outlined"
                        placeholder={t('Search help articles...')}
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        InputProps={{
                            startAdornment: (
                                <InputAdornment position="start">
                                    <SearchIcon color="primary" />
                                </InputAdornment>
                            ),
                            sx: {
                                borderRadius: '40px',
                                background: (theme) => theme.palette.mode === 'dark' ? 'rgba(30, 41, 59, 0.4)' : '#fff',
                                fontSize: '1.1rem',
                                px: 2,
                                border: '1px solid',
                                borderColor: 'divider'
                            }
                        }}
                    />
                </Box>
            </Box>

            {filteredData.length === 0 ? (
                <Paper sx={{ p: 10, textAlign: 'center', borderRadius: 8, background: 'action.hover', border: '1px dashed', borderColor: 'divider' }}>
                    <Typography color="text.secondary" variant="h6">{t('No matching help articles found.')}</Typography>
                    <Button onClick={() => setSearchQuery('')} sx={{ mt: 2, borderRadius: '20px' }} variant="outlined">{t('Clear search')}</Button>
                </Paper>
            ) : (
                <Stack spacing={8}>
                    {filteredData.map((cat, idx) => (
                        <Box key={idx}>
                            <Typography variant="h5" sx={{ mb: 4, display: 'flex', alignItems: 'center', gap: 2, fontWeight: 900, color: 'primary.main' }}>
                                {cat.icon === 'planet' && <PlanetIcon color="primary" />}
                                {cat.icon === 'interaction-warning' && <InteractionIcon color="warning" />}
                                {cat.icon === 'feature' && <FeatureIcon color="secondary" />}
                                {cat.icon === 'portfolio' && <PortfolioIcon color="warning" />}
                                {cat.icon === 'interaction-info' && <InteractionIcon color="info" />}
                                {cat.icon === 'privacy' && <PrivacyIcon color="error" />}
                                {cat.category}
                            </Typography>
                            <Box>
                                {cat.items.map((item, iIdx) => {
                                    const anchorId = item.title === t('Federation Domains') ? 'federation-domains' : undefined;
                                    const isExpanded = anchorId ? expandedKey === anchorId : false;
                                    const handleToggle = anchorId
                                        ? () => setExpandedKey(prev => (prev === anchorId ? null : anchorId))
                                        : undefined;
                                    return (
                                        <Accordion key={iIdx} sx={{
                                            background: (theme) => theme.palette.mode === 'dark' ? 'rgba(30, 41, 59, 0.3)' : '#fff',
                                            backdropFilter: (theme) => theme.palette.mode === 'dark' ? 'blur(20px)' : 'none',
                                            border: '1px solid',
                                            borderColor: 'divider',
                                            mb: 2,
                                            borderRadius: '16px !important',
                                            '&:before': { display: 'none' },
                                            overflow: 'hidden',
                                            '&.Mui-expanded': {
                                                borderColor: 'primary.main',
                                                background: (theme) => theme.palette.mode === 'dark' ? 'rgba(30, 41, 59, 0.6)' : '#fff',
                                            }
                                        }}
                                            {...(anchorId ? { id: anchorId, expanded: isExpanded, onChange: handleToggle } : {})}
                                        >
                                            <AccordionSummary id={anchorId} expandIcon={<ExpandMoreIcon />}>
                                                <Typography sx={{ fontWeight: 800, fontSize: '1.1rem', py: 1 }}>{item.title}</Typography>
                                            </AccordionSummary>
                                            <AccordionDetails sx={{ px: { xs: 2, md: 4 }, pb: 4, borderTop: '1px solid', borderColor: 'divider' }}>
                                                <Box sx={{ mt: 2 }}>
                                                    <MarkdownRenderer content={item.content} fontSize="1rem" color="text.secondary" />
                                                </Box>
                                            </AccordionDetails>
                                        </Accordion>
                                    );
                                })}
                            </Box>
                        </Box>
                    ))}
                </Stack>
            )}

            <Box sx={{
                mt: 15, p: { xs: 4, md: 6 },
                textAlign: 'center',
                background: (theme) => theme.palette.mode === 'dark'
                    ? 'linear-gradient(135deg, rgba(129, 140, 248, 0.1) 0%, rgba(45, 212, 191, 0.1) 100%)'
                    : 'linear-gradient(135deg, #f1f5f9 0%, #f8fafc 100%)',
                borderRadius: 8,
                border: '1px solid',
                borderColor: 'divider'
            }}>
                <Typography variant="h5" gutterBottom fontWeight={900}>
                    {t('Still have questions?')}
                </Typography>
                <Typography variant="body1" color="text.secondary" sx={{ mb: 4, maxWidth: 500, mx: 'auto' }}>
                    {t('Space は進化し続けています。機能のリクエストや不具合の報告は、コミュニティまでお寄せください。')}
                </Typography>
                <Stack direction="row" spacing={2} justifyContent="center" flexWrap="wrap">
                    <Button component={Link} to="/" variant="contained" size="large" sx={{ borderRadius: '30px', px: 6 }}>
                        {t('Back to Home')}
                    </Button>
                    <Button component={Link} to="/terms" variant="outlined" size="large" sx={{ borderRadius: '30px', px: 4 }}>
                        {t('Terms of Service')}
                    </Button>
                    <Button component={Link} to="/privacy" variant="outlined" size="large" sx={{ borderRadius: '30px', px: 4 }}>
                        {t('Privacy Policy')}
                    </Button>
                    <Button component={Link} to="/licenses" variant="outlined" size="large" sx={{ borderRadius: '30px', px: 4 }}>
                        {t('Open Source Licenses')}
                    </Button>
                </Stack>
            </Box>
        </Container>
    );
};

export default Help;
