import React from 'react';
import { Box, Typography, Breadcrumbs, Link, Button } from '@mui/material';
import NavigateNextIcon from '@mui/icons-material/NavigateNext';

interface Crumb { label: string; href?: string }
interface PageHeaderProps {
  title: string;
  subtitle?: string;
  breadcrumbs?: Crumb[];
  action?: { label: string; icon?: React.ReactNode; onClick: () => void };
  secondaryAction?: { label: string; icon?: React.ReactNode; onClick: () => void };
}

const PageHeader: React.FC<PageHeaderProps> = ({ title, subtitle, breadcrumbs, action, secondaryAction }) => (
  <Box sx={{ mb: 1.5 }}>
    {breadcrumbs && (
      <Breadcrumbs separator={<NavigateNextIcon sx={{ fontSize: 14 }} />} sx={{ mb: 0.25 }}>
        {breadcrumbs.map((crumb, i) =>
          crumb.href ? (
            <Link key={i} href={crumb.href} underline="hover" color="text.secondary" sx={{ fontSize: '0.73rem' }}>
              {crumb.label}
            </Link>
          ) : (
            <Typography key={i} color="text.primary" sx={{ fontWeight: 600, fontSize: '0.73rem' }}>
              {crumb.label}
            </Typography>
          )
        )}
      </Breadcrumbs>
    )}
    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1 }}>
      <Box>
        <Typography variant="h5" sx={{ fontWeight: 700, fontSize: '1.05rem', lineHeight: 1.25 }}>
          {title}
        </Typography>
        {subtitle && <Typography variant="body2" color="text.secondary" sx={{ fontSize: '0.75rem', mt: 0.15 }}>{subtitle}</Typography>}
      </Box>
      <Box sx={{ display: 'flex', gap: 1 }}>
        {secondaryAction && (
          <Button size="small" variant="outlined" startIcon={secondaryAction.icon} onClick={secondaryAction.onClick}>
            {secondaryAction.label}
          </Button>
        )}
        {action && (
          <Button size="small" variant="contained" startIcon={action.icon} onClick={action.onClick}>
            {action.label}
          </Button>
        )}
      </Box>
    </Box>
  </Box>
);

export default PageHeader;
