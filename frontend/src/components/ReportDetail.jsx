import React, { useEffect, useState } from 'react';
import { Box, Container, Typography, Paper, CircularProgress, Button } from '@mui/material';
import { useParams, Link } from 'react-router-dom';
import axios from 'axios';
import { useTranslation } from 'react-i18next';
import MarkdownRenderer from './MarkdownRenderer';

const ReportDetail = () => {
    const { t } = useTranslation();
    const { id } = useParams();
    const [report, setReport] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    useEffect(() => {
        const fetchReport = async () => {
            try {
                const res = await axios.get(`/api/reports/${id}`);
                setReport(res.data);
            } catch (err) {
                setError(t('Report not found'));
            } finally {
                setLoading(false);
            }
        };
        fetchReport();
    }, [id, t]);

    if (loading) {
        return (
            <Box sx={{ display: 'flex', justifyContent: 'center', mt: 8 }}>
                <CircularProgress />
            </Box>
        );
    }

    if (error) {
        return (
            <Container maxWidth="md" sx={{ py: 6 }}>
                <Typography variant="h6" color="text.secondary" align="center">
                    {error}
                </Typography>
                <Box sx={{ mt: 3, display: 'flex', justifyContent: 'center' }}>
                    <Button component={Link} to="/" variant="outlined">
                        {t('Back')}
                    </Button>
                </Box>
            </Container>
        );
    }

    return (
        <Container maxWidth="md" sx={{ py: 6 }}>
            <Paper sx={{ p: { xs: 3, sm: 4 }, borderRadius: 3, border: '1px solid', borderColor: 'divider' }}>
                <Typography variant="overline" color="text.secondary">
                    {report.createdAt ? new Date(report.createdAt).toLocaleDateString() : ''}
                </Typography>
                <Typography variant="h4" sx={{ fontWeight: 800, mt: 1, mb: 2 }}>
                    {report.title}
                </Typography>
                <Box sx={{ lineHeight: 1.8 }}>
                    <MarkdownRenderer content={report.content || ''} fontSize="1.05rem" />
                </Box>
            </Paper>
        </Container>
    );
};

export default ReportDetail;
