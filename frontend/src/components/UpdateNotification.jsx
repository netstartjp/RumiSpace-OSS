import React from 'react';
import { Dialog, DialogTitle, DialogContent, DialogActions, Button, Typography, Box, Link as MuiLink } from '@mui/material';
import { useNavigate } from 'react-router-dom';

const UpdateNotification = ({ open, onClose, version }) => {
    const navigate = useNavigate();

    const handleJumpToExperimental = (e) => {
        e.preventDefault();
        onClose();
        navigate('/settings?item=experimental');
    };

    return (
        <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
            <DialogTitle sx={{ fontWeight: 'bold', color: 'primary.main' }}>
                🎉 アップデートのお知らせ (v{version})
            </DialogTitle>
            <DialogContent dividers>
                <Box sx={{ py: 1 }}>
                    <Typography variant="subtitle1" fontWeight="bold" gutterBottom>
                        主な変更点:
                    </Typography>
                    <ul style={{ paddingLeft: '20px', margin: '10px 0' }}>
                        <li>
                            <Typography variant="body2" gutterBottom>
                                <strong>(試験的機能) 投稿リアルタイムモード</strong>を追加しました。
                                入力中の内容がリアルタイムで共有される機能です。
                            </Typography>
                        </li>
                        <li>
                            <Typography variant="body2" gutterBottom>
                                <strong>紹介ページ</strong>をリニューアルしました。ログインしていない状態でトップページにアクセスすると表示されます。
                            </Typography>
                        </li>
                    </ul>

                    <Box sx={{ mt: 3, p: 2, bgcolor: 'action.hover', borderRadius: 2 }}>
                        <Typography variant="body2" color="text.secondary">
                            リアルタイムモードは、設定の
                            <MuiLink href="#" onClick={handleJumpToExperimental} sx={{ mx: 0.5, fontWeight: 'bold' }}>
                                試験的機能タブ
                            </MuiLink>
                            から有効化できます。
                        </Typography>
                        <Typography variant="caption" color="error" sx={{ display: 'block', mt: 1 }}>
                            ※個人情報漏洩等のリスクがあるため、注意事項をよく読み自己責任でご利用ください。
                        </Typography>
                    </Box>
                </Box>
            </DialogContent>
            <DialogActions>
                <Button onClick={onClose} variant="contained" color="primary">
                    閉じる
                </Button>
            </DialogActions>
        </Dialog>
    );
};

export default UpdateNotification;
