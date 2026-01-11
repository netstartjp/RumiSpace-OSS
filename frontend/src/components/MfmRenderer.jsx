import React from 'react';
import * as Mfm from 'mfm-js';
import { Box, Typography, Link } from '@mui/material';

const MfmRenderer = ({ text }) => {
    if (!text) return null;

    const ast = Mfm.parse(text);

    const renderNode = (node, index) => {
        switch (node.type) {
            case 'text':
                // Split text by newlines and insert <br /> tags
                const textParts = node.props.text.split('\n');
                return (
                    <span key={index}>
                        {textParts.map((part, i) => (
                            <React.Fragment key={i}>
                                {part}
                                {i < textParts.length - 1 && <br />}
                            </React.Fragment>
                        ))}
                    </span>
                );

            case 'bold':
                return (
                    <Box component="span" fontWeight="bold" key={index}>
                        {node.children.map((child, i) => renderNode(child, i))}
                    </Box>
                );

            case 'italic':
                return (
                    <Box component="span" fontStyle="italic" key={index}>
                        {node.children.map((child, i) => renderNode(child, i))}
                    </Box>
                );

            case 'strike':
                return (
                    <Box component="span" sx={{ textDecoration: 'line-through' }} key={index}>
                        {node.children.map((child, i) => renderNode(child, i))}
                    </Box>
                );

            case 'link':
                return (
                    <Link href={node.props.url} target="_blank" rel="noopener noreferrer" key={index} color="secondary">
                        {node.children.map((child, i) => renderNode(child, i))}
                    </Link>
                );

            case 'url':
                return (
                    <Link href={node.props.url} target="_blank" rel="noopener noreferrer" key={index} color="secondary">
                        {node.props.url}
                    </Link>
                );

            case 'quote':
                return (
                    <Box
                        key={index}
                        sx={{
                            borderLeft: '3px solid',
                            borderColor: 'primary.main',
                            pl: 1,
                            my: 1,
                            opacity: 0.8
                        }}
                    >
                        {node.children.map((child, i) => renderNode(child, i))}
                    </Box>
                );

            case 'codeBlock':
                return (
                    <Box
                        component="pre"
                        key={index}
                        sx={{
                            bgcolor: 'rgba(0,0,0,0.5)',
                            p: 1,
                            borderRadius: 1,
                            overflowX: 'auto',
                            fontFamily: 'monospace',
                            fontSize: '0.85em'
                        }}
                    >
                        {node.props.code}
                    </Box>
                );

            case 'inlineCode':
                return (
                    <Box
                        component="span"
                        key={index}
                        sx={{
                            bgcolor: 'rgba(0,0,0,0.3)',
                            px: 0.5,
                            borderRadius: 0.5,
                            fontFamily: 'monospace'
                        }}
                    >
                        {node.props.code}
                    </Box>
                );
            case 'center':
                return (
                    <Box key={index} sx={{ textAlign: 'center', my: 1 }}>
                        {node.children.map((child, i) => renderNode(child, i))}
                    </Box>
                );

            case 'small':
                return (
                    <Box component="span" sx={{ fontSize: '0.8em', opacity: 0.8 }} key={index}>
                        {node.children.map((child, i) => renderNode(child, i))}
                    </Box>
                );

            case 'fn':
                // Simulating standard text for simplified rendering or custom font styles if needed.
                // MFM functions can be complex, often used for animations (tada, jelly, etc.)
                // For now, just render children.
                return (
                    <span key={index}>
                        {node.children.map((child, i) => renderNode(child, i))}
                    </span>
                );

            case 'unicodeEmoji':
                return <span key={index}>{node.props.emoji}</span>;

            case 'emojiCode':
                return <span key={index}>:{node.props.name}:</span>;

            default:
                // Handle container types or unknown types by rendering children if they exist
                if (node.children) {
                    return (
                        <span key={index}>
                            {node.children.map((child, i) => renderNode(child, i))}
                        </span>
                    );
                }
                return null;
        }
    };

    return (
        <Box sx={{ lineHeight: 1.6, wordBreak: 'break-word' }}>
            {ast.map((node, index) => renderNode(node, index))}
        </Box>
    );
};

export default MfmRenderer;
