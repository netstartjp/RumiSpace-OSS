import React, { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkBreaks from 'remark-breaks';
import { Box, Typography, Link } from '@mui/material';
import LinkConfirmDialog from './LinkConfirmDialog';

// Simple remark plugin to convert hashtags into links (skip inside code/links)
const remarkHashtags = () => {
    return (tree) => {
        const walk = (node, parent) => {
            if (!node) return;
            if (node.type === 'code' || node.type === 'inlineCode') return;
            if (node.children && Array.isArray(node.children)) {
                for (let i = 0; i < node.children.length; i++) {
                    walk(node.children[i], node);
                }
            }
            if (node.type === 'text' && parent && parent.type !== 'link') {
                const text = node.value;
                const regex = /#[\p{L}\p{N}_]+/gu;
                let match;
                const newNodes = [];
                let lastIndex = 0;
                while ((match = regex.exec(text)) !== null) {
                    const start = match.index;
                    const end = regex.lastIndex;
                    if (start > lastIndex) {
                        newNodes.push({ type: 'text', value: text.slice(lastIndex, start) });
                    }
                    const tag = match[0];
                    newNodes.push({
                        type: 'link',
                        url: `/search?query=${encodeURIComponent(tag)}`,
                        children: [{ type: 'text', value: tag }],
                        data: { hProperties: { className: 'hashtag-link' } }
                    });
                    lastIndex = end;
                }
                if (newNodes.length > 0) {
                    if (lastIndex < text.length) {
                        newNodes.push({ type: 'text', value: text.slice(lastIndex) });
                    }
                    parent.children = [
                        ...parent.children.slice(0, parent.children.indexOf(node)),
                        ...newNodes,
                        ...parent.children.slice(parent.children.indexOf(node) + 1)
                    ];
                }
            }
        };
        walk(tree, null);
    };
};

// Simple remark plugin to convert fediverse mentions into links (skip inside code/links)
const remarkMentions = ({ host, linkPrefix = '/federation/profile?handle=' } = {}) => {
    return (tree) => {
        const walk = (node, parent) => {
            if (!node) return;
            if (node.type === 'code' || node.type === 'inlineCode') return;
            if (node.children && Array.isArray(node.children)) {
                for (let i = 0; i < node.children.length; i++) {
                    walk(node.children[i], node);
                }
            }
            if (node.type === 'text' && parent && parent.type !== 'link') {
                const text = node.value;
                const regex = /@([\p{L}\p{N}_]+)(@([A-Za-z0-9.-]+))?/gu;
                let match;
                const newNodes = [];
                let lastIndex = 0;
                while ((match = regex.exec(text)) !== null) {
                    const start = match.index;
                    const end = regex.lastIndex;
                    const prevChar = start > 0 ? text[start - 1] : '';
                    if (prevChar && /[\p{L}\p{N}_]/u.test(prevChar)) {
                        continue;
                    }
                    const username = match[1];
                    const explicitHost = match[3];
                    const resolvedHost = explicitHost || host;
                    if (!resolvedHost) {
                        continue;
                    }

                    if (start > lastIndex) {
                        newNodes.push({ type: 'text', value: text.slice(lastIndex, start) });
                    }
                    const handle = `@${username}@${resolvedHost}`;
                    newNodes.push({
                        type: 'link',
                        url: `${linkPrefix}${encodeURIComponent(handle)}`,
                        children: [{ type: 'text', value: handle }],
                        data: { hProperties: { className: 'mention-link' } }
                    });
                    lastIndex = end;
                }
                if (newNodes.length > 0) {
                    if (lastIndex < text.length) {
                        newNodes.push({ type: 'text', value: text.slice(lastIndex) });
                    }
                    parent.children = [
                        ...parent.children.slice(0, parent.children.indexOf(node)),
                        ...newNodes,
                        ...parent.children.slice(parent.children.indexOf(node) + 1)
                    ];
                }
            }
        };
        walk(tree, null);
    };
};

const MarkdownRenderer = ({ content, fontSize = '1rem', color = 'text.primary', mentionHost = null, enableMentionLinks = false }) => {
    const [confirmOpen, setConfirmOpen] = useState(false);
    const [targetUrl, setTargetUrl] = useState('');

    if (!content) return null;

    const handleLinkClick = (e, url) => {
        if (!url) return;
        
        // 内部パスなどの場合は通常の遷移を許可
        if (!url.startsWith('http')) return;

        const trustedDomains = ['zensky-pj.com', 'zs.s-zensky.com', 'opensa.xyz'];
        try {
            const urlObj = new URL(url);
            e.preventDefault(); // Prevent default only if it's a valid absolute URL we want to check
            
            if (trustedDomains.some(domain => urlObj.hostname === domain || urlObj.hostname.endsWith('.' + domain))) {
                window.open(url, '_blank', 'noopener,noreferrer');
                return;
            }
            
            setTargetUrl(url);
            setConfirmOpen(true);
        } catch (err) {
            // If URL is invalid, let the browser handle it or ignore
            console.warn("Invalid URL in markdown:", url);
        }
    };

    const handleConfirmLink = () => {
        window.open(targetUrl, '_blank', 'noopener,noreferrer');
        setConfirmOpen(false);
    };

    return (
        <Box
            sx={{
                '& p': {
                    margin: 0,
                    marginBottom: '0.8em',
                    lineHeight: 1.6,
                    fontSize: fontSize,
                    color: color,
                },
                '& p:last-child': {
                    marginBottom: 0,
                },
                '& h1, & h2, & h3, & h4, & h5, & h6': {
                    margin: '1.2em 0 0.6em 0',
                    fontWeight: 700,
                    color: 'text.primary',
                    lineHeight: 1.3,
                },
                '& h1': { fontSize: '1.6em' },
                '& h2': { fontSize: '1.4em' },
                '& h3': { fontSize: '1.2em' },
                '& ul, & ol': {
                    paddingLeft: '1.5em',
                    marginBottom: '1em',
                },
                '& li': {
                    marginBottom: '0.4em',
                    lineHeight: 1.5,
                },
                '& blockquote': {
                    borderLeft: '4px solid',
                    borderColor: 'primary.main',
                    margin: '1em 0',
                    paddingLeft: '1em',
                    fontStyle: 'italic',
                    background: 'action.hover',
                    padding: '0.5em 0.5em 0.5em 1em',
                    borderRadius: '0 8px 8px 0',
                },
                '& pre': {
                    background: 'background.default',
                    padding: '1em',
                    borderRadius: '8px',
                    overflowX: 'auto',
                    fontFamily: 'monospace',
                    fontSize: '0.9em',
                    margin: '1em 0',
                    border: '1px solid',
                    borderColor: 'divider'
                },
                '& code': {
                    background: 'action.selected',
                    padding: '0.2em 0.4em',
                    borderRadius: '4px',
                    fontFamily: 'monospace',
                    fontSize: '0.9em',
                },
                '& a': {
                    color: 'secondary.main',
                    textDecoration: 'none',
                    fontWeight: 500,
                    '&:hover': {
                        textDecoration: 'underline',
                    }
                },
                '& table': {
                    width: '100%',
                    borderCollapse: 'collapse',
                    margin: '1em 0',
                    fontSize: '0.9em',
                },
                '& th': {
                    borderBottom: '2px solid',
                    borderColor: 'divider',
                    textAlign: 'left',
                    padding: '0.5em',
                    fontWeight: 700,
                },
                '& td': {
                    borderBottom: '1px solid',
                    borderColor: 'divider',
                    padding: '0.5em',
                },
                '& img': {
                    maxWidth: '100%',
                    borderRadius: '8px',
                    margin: '1em 0',
                },
                '& hr': {
                    border: 'none',
                    borderTop: '1px solid rgba(255,255,255,0.1)',
                    margin: '2em 0',
                },
                '& .hashtag-link': {
                    color: '#ff9800',
                    fontWeight: 700
                },
                '& .mention-link': {
                    color: '#ff9800',
                    fontWeight: 700
                }
            }}
        >
            <ReactMarkdown 
                remarkPlugins={[
                    remarkGfm,
                    remarkBreaks,
                    remarkHashtags,
                    ...(enableMentionLinks ? [remarkMentions({ host: mentionHost })] : [])
                ]}
                components={{
                    // Override link to use confirmation dialog if external
                    a: ({ node, ...props }) => {
                        return (
                            <a 
                                {...props} 
                                onClick={(e) => handleLinkClick(e, props.href)}
                            />
                        );
                    }
                }}
            >
                {content}
            </ReactMarkdown>
            
            <LinkConfirmDialog 
                open={confirmOpen} 
                url={targetUrl} 
                onClose={() => setConfirmOpen(false)} 
                onConfirm={handleConfirmLink} 
            />
        </Box>
    );
};

export default MarkdownRenderer;
