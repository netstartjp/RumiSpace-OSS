import React from 'react';
import { Container, Typography, Box, Paper, Divider, useTheme } from '@mui/material';
import { useTranslation } from 'react-i18next';

const Privacy = () => {
    const { t } = useTranslation();
    const theme = useTheme();

    return (
        <Container maxWidth="md" sx={{ mt: 8, mb: 10 }}>
            <Paper sx={{
                p: { xs: 3, md: 6 },
                background: theme.palette.mode === 'dark' ? 'rgba(30, 41, 59, 0.4)' : '#ffffff',
                backdropFilter: theme.palette.mode === 'dark' ? 'blur(20px)' : 'none',
                borderRadius: '24px',
                border: '1px solid',
                borderColor: 'divider',
                boxShadow: theme.palette.mode === 'dark' ? '0 25px 50px -12px rgba(0, 0, 0, 0.5)' : '0 10px 30px rgba(0,0,0,0.05)'
            }}>
                <Typography variant="h3" component="h1" gutterBottom sx={{
                    fontWeight: 800,
                    background: 'linear-gradient(135deg, #fff 0%, #94a3b8 100%)',
                    WebkitBackgroundClip: 'text',
                    WebkitTextFillColor: 'transparent',
                    mb: 4
                }}>
                    {t('Privacy Policy')}
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
                    改定日: 2026-01-08
                </Typography>

                <Typography variant="body1" paragraph>
                    本ポリシーは、Rumi Space(以下「本サービス」)における個人情報の取り扱いについて定めます。
                </Typography>

                {/* 第1条 */}
                <Box sx={{ mt: 5 }}>
                    <Typography variant="h5" sx={{ fontWeight: 700, mb: 2, color: 'primary.light' }}>
                        第1条 取得する情報
                    </Typography>
                    <Typography variant="body1" paragraph>
                        本サービスは、以下の情報を取得する場合があります。
                    </Typography>
                    <ul style={{ color: 'inherit', opacity: 0.8, paddingLeft: '20px', lineHeight: '1.8' }}>
                        <li>アカウント情報(ユーザー名、メールアドレス、プロフィール等)</li>
                        <li>投稿・コメント・リアクションなどのコンテンツ</li>
                        <li>IPアドレス、ブラウザ情報、端末情報、アクセスログ</li>
                        <li>Cookie、ローカルストレージ等の識別子</li>
                        <li>プッシュ通知に関するトークン情報</li>
                        <li>SAuthの認可時に送信されるclient_id、scope、redirect_uri等</li>
                    </ul>
                </Box>

                <Divider sx={{ my: 4, opacity: 0.1 }} />

                {/* 第2条 */}
                <Box>
                    <Typography variant="h5" sx={{ fontWeight: 700, mb: 2, color: 'primary.light' }}>
                        第2条 利用目的
                    </Typography>
                    <Typography variant="body1" paragraph>
                        取得した情報は、以下の目的で利用します。
                    </Typography>
                    <ul style={{ color: 'inherit', opacity: 0.8, paddingLeft: '20px', lineHeight: '1.8' }}>
                        <li>本サービスの提供、運営、本人確認</li>
                        <li>不正利用の防止やセキュリティ対策</li>
                        <li>通知の配信、サポート対応</li>
                        <li>機能改善のための分析</li>
                        <li>API/SAuthの適正な運用</li>
                    </ul>
                </Box>

                <Divider sx={{ my: 4, opacity: 0.1 }} />

                {/* 第3条 */}
                <Box>
                    <Typography variant="h5" sx={{ fontWeight: 700, mb: 2, color: 'primary.light' }}>
                        第3条 連携・通信の特性とデータ削除の限界
                    </Typography>
                    <Typography variant="body1" paragraph>
                        連合(Fediverse)機能では、ActivityPubにより外部サーバーとデータの送受信が行われます。
                        <strong>一度外部サーバーへ配送された情報は、当サービスの管理外となります。</strong>
                    </Typography>
                    <Typography variant="body1" paragraph>
                        当サービス上で投稿やアカウントを削除しても、連携先の外部サーバー上にデータが残り続ける可能性があります。
                        <strong>当サービスは、外部サーバー上のデータの削除を技術的に保証することはできません。</strong>
                    </Typography>
                    <Typography variant="body1" paragraph>
                        ライブ配信などWebRTCのP2P通信を利用する機能では、配信者と視聴者のIPアドレスが相互に見える場合があります。
                    </Typography>
                </Box>

                <Divider sx={{ my: 4, opacity: 0.1 }} />

                {/* 第4条 */}
                <Box>
                    <Typography variant="h5" sx={{ fontWeight: 700, mb: 2, color: 'primary.light' }}>
                        第4条 第三者提供
                    </Typography>
                    <Typography variant="body1" paragraph>
                        法令に基づく場合を除き、本人の同意なく個人情報を第三者に提供しません。
                    </Typography>
                    <Typography variant="body1" paragraph>
                        ただし、SAuthの同意画面で許可された範囲の情報は、ユーザーの同意に基づき外部アプリへ提供されます。
                    </Typography>
                </Box>

                <Divider sx={{ my: 4, opacity: 0.1 }} />

                {/* クラウドフレア */}
                <Box>
                    <Typography variant="h5" sx={{ fontWeight: 700, mb: 2, color: 'primary.light' }}>
                        第5条 外部サービスの利用 (Cloudflare)
                    </Typography>
                    <Typography variant="body1" paragraph>
                        本サービスは、パフォーマンスの向上とセキュリティ確保のためにCloudflareを利用しています。
                        本サービスを利用することで、ユーザーはCloudflareのプライバシーポリシーに同意したものとみなされます。
                    </Typography>
                    <Typography variant="body1" paragraph>
                        <a href="https://www.cloudflare.com/privacypolicy/" target="_blank" rel="noopener noreferrer" style={{ color: theme.palette.primary.main }}>
                            Cloudflare Privacy Policy
                        </a>
                    </Typography>
                </Box>

                <Divider sx={{ my: 4, opacity: 0.1 }} />

                {/* 第5条 */}
                <Box>
                    <Typography variant="h5" sx={{ fontWeight: 700, mb: 2, color: 'primary.light' }}>
                        第6条 保存期間と完全削除の非保証
                    </Typography>
                    <Typography variant="body1" paragraph>
                        取得した情報は、利用目的の達成に必要な期間保持し、不要となった場合に適切に削除します。
                    </Typography>
                    <Typography variant="body1" paragraph>
                        アカウント削除後も、法令遵守や不正対応などの正当な理由により、投稿情報の一部がデータベースに保持される場合があります。
                        また、バックアップデータ等に情報が一定期間残る場合があり、即時の完全削除は保証されません。
                    </Typography>
                </Box>

                <Divider sx={{ my: 4, opacity: 0.1 }} />

                {/* お問い合わせ */}
                <Box>
                    <Typography variant="h5" sx={{ fontWeight: 700, mb: 2, color: 'primary.light' }}>
                        お問い合わせ
                    </Typography>
                    <Typography variant="body1" paragraph>
                        本ポリシーに関するお問い合わせは以下までご連絡ください。<br />
                        <strong>support@zslink.xyz</strong>
                    </Typography>
                </Box>

                <Divider sx={{ my: 4, opacity: 0.1 }} />

                <Box>
                    <Typography variant="body2" color="text.secondary" sx={{ fontStyle: 'italic', lineHeight: 1.6 }}>
                        本規約およびプライバシーポリシーは、社会情勢やサービスの運営状況に応じて、事前の通知なく変更される場合があります。変更された内容は、本サービス上に掲載された時点から適用されます。
                        変更内容に同意いただけない場合は、速やかに本サービスへご連絡いただくか、アカウントを削除して利用を停止してください。継続して利用される場合は、変更後の内容に同意したものとみなします。
                    </Typography>
                </Box>
            </Paper>
        </Container>
    );
};

export default Privacy;
