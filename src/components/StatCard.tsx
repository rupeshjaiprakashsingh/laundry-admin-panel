import React from 'react';
import {
  Box, Card, CardContent, Typography, alpha, useTheme,
} from '@mui/material';
import type { SvgIconComponent } from '@mui/icons-material';

interface StatCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  Icon: SvgIconComponent;
  color: string;
  trend?: { value: number; label: string };
}

const StatCard: React.FC<StatCardProps> = ({ title, value, subtitle, Icon, color, trend }) => {
  const theme = useTheme();
  return (
    <Card sx={{ height: '100%', position: 'relative', overflow: 'hidden' }}>
      <Box
        sx={{
          position: 'absolute', top: -20, right: -20,
          width: 120, height: 120, borderRadius: '50%',
          background: alpha(color, 0.12),
        }}
      />
      <CardContent sx={{ p: 1.75, '&:last-child': { pb: 1.75 } }}>
        <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
          <Box>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 0.5, fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.4, fontSize: '0.68rem' }}>
              {title}
            </Typography>
            <Typography variant="h4" sx={{ fontWeight: 800, fontSize: '1.25rem', color: theme.palette.text.primary, lineHeight: 1.1 }}>
              {value}
            </Typography>
            {subtitle && (
              <Typography variant="body2" color="text.secondary" sx={{ mt: 0.35, fontSize: '0.72rem' }}>
                {subtitle}
              </Typography>
            )}
            {trend && (
              <Box sx={{ mt: 0.5, display: 'flex', alignItems: 'center', gap: 0.5 }}>
                <Typography
                  variant="caption"
                  sx={{ color: trend.value >= 0 ? 'success.main' : 'error.main', fontWeight: 700 }}
                >
                  {trend.value >= 0 ? '↑' : '↓'} {Math.abs(trend.value)}%
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  {trend.label}
                </Typography>
              </Box>
            )}
          </Box>
          <Box
            sx={{
              width: 38, height: 38, borderRadius: 2,
              background: alpha(color, 0.15),
              display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
            }}
          >
            <Icon sx={{ color, fontSize: 20 }} />
          </Box>
        </Box>
      </CardContent>
    </Card>
  );
};

export default StatCard;
