import React from 'react';
import { Container, Typography, Box, Paper, Divider, useTheme } from '@mui/material';
import { useTranslation } from 'react-i18next';

const Terms = () => {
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
                    {t('Terms of Service')}
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
                    改定日: 2026-01-08
                </Typography>
                <Typography variant="body1" paragraph>
                    本規約は、Rumi Space(以下「本サービス」)の利用条件を定めるものです。本サービスをご利用いただく場合、本規約に同意いただいたものとみなします。
                </Typography>

                {/* 第1条 */}
                <Box sx={{ mt: 5 }}>
                    <Typography variant="h5" sx={{ fontWeight: 700, mb: 2, color: 'primary.light' }}>
                        第1条 適用
                    </Typography>
                    <Typography variant="body1" paragraph>
                        本規約は、ユーザーと運営との間の本サービス利用に関わる一切の関係に適用されます。
                    </Typography>
                </Box>

                <Divider sx={{ my: 4, opacity: 0.1 }} />

                {/* 第2条 */}
                <Box>
                    <Typography variant="h5" sx={{ fontWeight: 700, mb: 2, color: 'primary.light' }}>
                        第2条 利用条件
                    </Typography>
                    <Typography variant="body1" paragraph>
                        本サービスは13歳以上の方を対象としています。未成年の方は保護者の同意を得た上でご利用ください。
                    </Typography>
                    <Typography variant="body1" paragraph>
                        登録情報は正確かつ最新の内容を保持してください。
                    </Typography>
                    <Typography variant="body1" paragraph>
                        アカウントの管理はユーザーの責任で行い、第三者に利用させてはなりません。
                    </Typography>
                </Box>

                <Divider sx={{ my: 4, opacity: 0.1 }} />

                {/* 第3条 */}
                <Box>
                    <Typography variant="h5" sx={{ fontWeight: 700, mb: 2, color: 'primary.light' }}>
                        第3条 禁止事項
                    </Typography>
                    <Typography variant="body1" paragraph>
                        以下の行為を禁止します。
                    </Typography>
                    <ul style={{ color: 'inherit', opacity: 0.8, paddingLeft: '20px', lineHeight: '1.8' }}>
                        <li>法令または公序良俗に違反する行為</li>
                        <li>他者の権利(著作権、商標権、肖像権、プライバシー等)を侵害する行為</li>
                        <li>誹謗中傷、差別、ハラスメント、なりすまし行為</li>
                        <li>スパム、過度な広告、宣伝目的のみの投稿</li>
                        <li>センシティブ画像(露骨な性表現や過度に暴力的な表現等)の投稿</li>
                        <li>不正アクセス、脆弱性の悪用、マルウェア配布</li>
                        <li>過度な自動化やスクレイピングによる負荷を与える行為</li>
                        <li>APIやSAuthの不正利用、許可外のデータ収集</li>
                        <li>本サービスの運営や他ユーザーの利用を妨げる行為</li>
                    </ul>
                </Box>

                <Divider sx={{ my: 4, opacity: 0.1 }} />

                {/* 第4条 */}
                <Box>
                    <Typography variant="h5" sx={{ fontWeight: 700, mb: 2, color: 'primary.light' }}>
                        第4条 投稿コンテンツ
                    </Typography>
                    <Typography variant="body1" paragraph>
                        投稿内容はユーザーが責任を負います。投稿によって生じた損害について運営は責任を負いません。
                    </Typography>
                    <Typography variant="body1" paragraph>
                        ユーザーは本サービスに対し、投稿コンテンツを表示・配信・保存するための非独占的な利用許諾を与えるものとします。
                    </Typography>
                    <Typography variant="body1" paragraph>
                        連合(Fediverse)を有効にしている場合、投稿が外部サーバーへ配送されることがあります。
                    </Typography>
                    <Typography variant="body1" paragraph>
                        外部サーバーへ配送された投稿は相手側に残る場合があり、削除や非公開の反映を保証できません。
                    </Typography>
                    <Typography variant="body1" paragraph>
                        アカウント削除後も、法令遵守や不正対応などの正当な理由により、投稿情報の一部がデータベースに保持される場合があります。
                    </Typography>
                </Box>

                <Divider sx={{ my: 4, opacity: 0.1 }} />

                {/* 第5条 */}
                <Box>
                    <Typography variant="h5" sx={{ fontWeight: 700, mb: 2, color: 'primary.light' }}>
                        第5条 連携機能
                    </Typography>
                    <Typography variant="body1" paragraph>
                        本サービスはFediverseや外部アプリ連携(SAuth)などの機能を提供する場合があります。
                    </Typography>
                    <Typography variant="body1" paragraph>
                        外部サービスとの連携により、当該サービスの規約や方針が適用される場合があります。
                    </Typography>
                    <Typography variant="body1" paragraph>
                        連携機能は予告なく変更・停止することがあります。
                    </Typography>
                </Box>

                <Divider sx={{ my: 4, opacity: 0.1 }} />

                {/* 第6条 */}
                <Box>
                    <Typography variant="h5" sx={{ fontWeight: 700, mb: 2, color: 'primary.light' }}>
                        第6条 免責事項
                    </Typography>
                    <Typography variant="body1" paragraph>
                        本サービスは現状有姿で提供され、正確性、完全性、有用性について保証しません。
                    </Typography>
                    <Typography variant="body1" paragraph>
                        ユーザーが本サービスを利用したことで発生した責任や損失、被害等について、運営は一切の負担および責任を負わないものとします。
                    </Typography>
                </Box>

                <Divider sx={{ my: 4, opacity: 0.1 }} />

                {/* 第7条 */}
                <Box>
                    <Typography variant="h5" sx={{ fontWeight: 700, mb: 2, color: 'primary.light' }}>
                        第7条 退会・利用停止
                    </Typography>
                    <Typography variant="body1" paragraph>
                        運営は、以下の場合に通知なく利用停止またはアカウント削除を行うことがあります。
                    </Typography>
                    <ul style={{ color: 'inherit', opacity: 0.8, paddingLeft: '20px', lineHeight: '1.8' }}>
                        <li><strong>規約違反:</strong> 禁止事項に該当する行為が確認された場合</li>
                        <li><strong>情報の不備:</strong> 登録情報に重大な虚偽がある場合</li>
                        <li><strong>セキュリティ:</strong> 不正アクセスや悪用が疑われる場合</li>
                    </ul>
                </Box>

                <Divider sx={{ my: 4, opacity: 0.1 }} />

                {/* 第8条 */}
                <Box>
                    <Typography variant="h5" sx={{ fontWeight: 700, mb: 2, color: 'primary.light' }}>
                        第8条 連合(Fediverse)について
                    </Typography>
                    <Typography variant="body1" paragraph>
                        連合機能を利用する場合、ActivityPubに基づき外部サーバーと通信を行います。
                    </Typography>
                    <ul style={{ color: 'inherit', opacity: 0.8, paddingLeft: '20px', lineHeight: '1.8' }}>
                        <li><strong>配送先:</strong> 投稿が外部サーバーに配送されることがあります。</li>
                        <li><strong>公開範囲:</strong> 相手側の公開設定や運用方針が適用される場合があります。</li>
                        <li><strong>取り扱い:</strong> 相手側サーバーでの表示・保存について運営は責任を負いません。</li>
                    </ul>
                </Box>

                <Divider sx={{ my: 4, opacity: 0.1 }} />

                {/* 行動規範 */}
                <Box>
                    <Typography variant="h5" sx={{ fontWeight: 700, mb: 2, color: 'primary.light' }}>
                        行動規範
                    </Typography>
                    <Typography variant="body1" paragraph>
                        ここは利用規約をかみ砕いて整理したガイドです。禁止事項ではないけれど、気持ちよく使うための配慮やマナーも含みます。
                    </Typography>
                    <Typography variant="body1" paragraph>
                        まず、相手の立場に立って発言することを大切にしてください。違いがあっても、人格ではなく内容に向き合い、過度に攻撃的な表現は避けましょう。
                    </Typography>
                    <Typography variant="body1" paragraph>
                        誤解が起きやすい話題は、背景や意図を短く添えると安心です。断定的な表現より、事実と意見を分けて書くと伝わりやすくなります。
                    </Typography>
                    <Typography variant="body1" paragraph>
                        迷惑になりそうな投稿量や過度な宣伝は控えめにし、見た人が安心できる文脈や説明を添えると親切です。
                    </Typography>
                    <Typography variant="body1" paragraph>
                        返信や引用は、相手に届くことを意識して節度ある言葉選びをお願いします。挑発的なやり取りは、いったん時間を置くのも良い選択です。
                    </Typography>
                    <Typography variant="body1" paragraph>
                        画像や動画は、閲覧者の気持ちに配慮した内容を選び、センシティブと判断されるものは投稿しないでください。
                    </Typography>
                    <Typography variant="body1" paragraph>
                        個人情報の取り扱いには注意してください。自分や他者の住所・連絡先・位置情報など、公開して困る情報は書かないようにしましょう。
                    </Typography>
                    <Typography variant="body1" paragraph>
                        外部リンクを共有する場合は、リンク先の内容や安全性に配慮し、必要に応じて注意書きを添えることを推奨します。
                    </Typography>
                    <Typography variant="body1" paragraph>
                        連合(Fediverse)を利用している場合は、投稿が外部に広がる可能性を意識し、公開の範囲や表現に注意を払いましょう。
                    </Typography>
                    <Typography variant="body1" paragraph>
                        創作や引用は、出典の明示や適切なクレジットを心がけてください。小さな配慮がコミュニティの信頼を高めます。
                    </Typography>
                    <Typography variant="body1" paragraph>
                        コミュニティの雰囲気づくりに協力してください。初心者に優しく、説明や誘導を行うことで居心地のよい場になります。
                    </Typography>
                    <Typography variant="body1" paragraph>
                        困ったことがあれば、無理に拡散で対処せず、通報やお問い合わせを活用してください。
                    </Typography>
                </Box>

                <Divider sx={{ my: 4, opacity: 0.1 }} />

                {/* お問い合わせ */}
                <Box>
                    <Typography variant="h5" sx={{ fontWeight: 700, mb: 2, color: 'primary.light' }}>
                        お問い合わせ
                    </Typography>
                    <Typography variant="body1" paragraph>
                        ご不明点がある場合は以下へご連絡ください。<br />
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

export default Terms;
