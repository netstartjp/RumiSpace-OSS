import React, { useState, useEffect } from 'react';
import {
    Container, Typography, Box, Paper, Table, TableBody, TableCell,
    TableContainer, TableHead, TableRow, CircularProgress, Link, Chip,
    Accordion, AccordionSummary, AccordionDetails
} from '@mui/material';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import { useTranslation } from 'react-i18next';
import { Link as RouterLink } from 'react-router-dom';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';

const Licenses = () => {
    const { t } = useTranslation();
    const [licenses, setLicenses] = useState({});
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        fetch('/licenses.json')
            .then(res => res.json())
            .then(data => {
                setLicenses(data);
                setLoading(false);
            })
            .catch(err => {
                console.error('Failed to load licenses:', err);
                setLoading(false);
            });
    }, []);

    if (loading) {
        return (
            <Container maxWidth="lg" sx={{ py: 4, display: 'flex', justifyContent: 'center' }}>
                <CircularProgress />
            </Container>
        );
    }

    const licenseEntries = Object.entries(licenses);

    return (
        <Container maxWidth="lg" sx={{ py: 4 }}>
            <Box sx={{ mb: 3, display: 'flex', alignItems: 'center', gap: 2 }}>
                <Link component={RouterLink} to="/help" sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                    <ArrowBackIcon fontSize="small" />
                    {t('Back to Help')}
                </Link>
            </Box>

            <Typography variant="h4" gutterBottom sx={{ fontWeight: 700, mb: 3 }}>
                {t('Open Source Licenses')}
            </Typography>

            <Typography variant="body1" color="text.secondary" sx={{ mb: 3 }}>
                {t('This application uses the following open source software. We are grateful to all contributors.')}
            </Typography>


            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                {licenseEntries.map(([name, info]) => (
                    <Paper key={name} sx={{ bgcolor: 'background.paper' }}>
                        <Accordion>
                            <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, width: '100%', pr: 2 }}>
                                    <Typography sx={{ flexGrow: 1, fontWeight: 500 }}>{name}</Typography>
                                    <Chip
                                        label={info.licenses || 'Unknown'}
                                        size="small"
                                        color={info.licenses ? 'primary' : 'default'}
                                    />
                                </Box>
                            </AccordionSummary>
                            <AccordionDetails>
                                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                                    {info.repository && (
                                        <Box>
                                            <Typography variant="caption" color="text.secondary">
                                                {t('Repository')}:
                                            </Typography>
                                            <Link
                                                href={info.repository}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                sx={{ ml: 1 }}
                                            >
                                                {info.repository}
                                            </Link>
                                        </Box>
                                    )}
                                    {info.licenseText && (
                                        <Box>
                                            <Typography variant="caption" color="text.secondary" gutterBottom>
                                                {t('License Text')}:
                                            </Typography>
                                            <Paper
                                                sx={{
                                                    p: 2,
                                                    bgcolor: 'action.hover',
                                                    maxHeight: 400,
                                                    overflowY: 'auto',
                                                    fontFamily: 'monospace',
                                                    fontSize: '0.75rem',
                                                    whiteSpace: 'pre-wrap',
                                                    wordBreak: 'break-word'
                                                }}
                                            >
                                                {info.licenseText}
                                            </Paper>
                                        </Box>
                                    )}
                                </Box>
                            </AccordionDetails>
                        </Accordion>
                    </Paper>
                ))}
            </Box>


            <Box sx={{ mt: 3, p: 2, bgcolor: 'action.hover', borderRadius: 2 }}>
                <Typography variant="caption" color="text.secondary">
                    {t('Total packages')}: {licenseEntries.length}
                </Typography>
            </Box>

            <Box sx={{ mt: 2, p: 2, bgcolor: 'primary.main', color: 'primary.contrastText', borderRadius: 2, textAlign: 'center' }}>
                <Typography variant="body2">
                    {t('This service is built with Node.js')}
                </Typography>
            </Box>
        </Container>
    );
};

export default Licenses;
