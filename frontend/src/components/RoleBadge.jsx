import React from 'react';
import { Chip } from '@mui/material';

const RoleBadge = ({ role, size = 'small' }) => {
    if (!role) return null;

    return (
        <Chip
            label={role.name}
            size={size}
            sx={{
                backgroundColor: role.color || '#3b82f6',
                color: '#fff',
                fontWeight: 600,
                height: size === 'small' ? '20px' : '24px',
                fontSize: size === 'small' ? '0.7rem' : '0.8rem',
                borderRadius: '4px',
                ml: 0.5,
                '& .MuiChip-label': {
                    px: 1,
                },
            }}
        />
    );
};

export default RoleBadge;
