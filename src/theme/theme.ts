import { createTheme, type PaletteMode } from '@mui/material';

export const getTheme = (mode: PaletteMode) =>
  createTheme({
    palette: {
      mode,
      primary: { main: '#6366F1', light: '#818CF8', dark: '#4F46E5', contrastText: '#fff' },
      secondary: { main: '#0EA5E9', light: '#38BDF8', dark: '#0284C7', contrastText: '#fff' },
      success: { main: '#10B981', light: '#34D399', dark: '#059669' },
      warning: { main: '#F59E0B', light: '#FCD34D', dark: '#D97706' },
      error: { main: '#EF4444', light: '#F87171', dark: '#DC2626' },
      background:
        mode === 'dark'
          ? { default: '#0F172A', paper: '#1E293B' }
          : { default: '#F1F5F9', paper: '#FFFFFF' },
      text:
        mode === 'dark'
          ? { primary: '#F1F5F9', secondary: '#94A3B8' }
          : { primary: '#0F172A', secondary: '#64748B' },
    },
    typography: {
      fontFamily: '"Inter", "Roboto", sans-serif',
      fontSize: 12.5,
      h1: { fontWeight: 800, fontSize: '1.6rem' },
      h2: { fontWeight: 700, fontSize: '1.4rem' },
      h3: { fontWeight: 700, fontSize: '1.25rem' },
      h4: { fontWeight: 700, fontSize: '1.12rem' },
      h5: { fontWeight: 700, fontSize: '1.02rem' },
      h6: { fontWeight: 600, fontSize: '0.92rem' },
      subtitle1: { fontSize: '0.84rem' },
      subtitle2: { fontSize: '0.78rem' },
      body1: { fontSize: '0.8rem' },
      body2: { fontSize: '0.76rem' },
      caption: { fontSize: '0.7rem' },
      button: { fontSize: '0.76rem', fontWeight: 600 },
    },
    shape: { borderRadius: 10 },
    components: {
      MuiButton: {
        defaultProps: { size: 'small' },
        styleOverrides: {
          root: { textTransform: 'none', fontWeight: 600, borderRadius: 8, fontSize: '0.76rem', padding: '5px 12px' },
        },
      },
      MuiTab: {
        styleOverrides: {
          root: { textTransform: 'none', fontWeight: 700, fontSize: '0.76rem', minHeight: 36, padding: '6px 12px' },
        },
      },
      MuiTabs: {
        styleOverrides: {
          root: { minHeight: 36 },
        },
      },
      MuiCard: {
        styleOverrides: {
          root: {
            backgroundImage: 'none',
            border: mode === 'dark' ? '1px solid rgba(255,255,255,0.06)' : '1px solid rgba(0,0,0,0.06)',
          },
        },
      },
      MuiDrawer: {
        styleOverrides: {
          paper: {
            backgroundImage: 'none',
            background: mode === 'dark' ? '#0F172A' : '#FFFFFF',
            borderRight: mode === 'dark' ? '1px solid rgba(255,255,255,0.06)' : '1px solid rgba(0,0,0,0.08)',
          },
        },
      },
      MuiAppBar: {
        styleOverrides: {
          root: {
            backgroundImage: 'none',
            background: mode === 'dark' ? 'rgba(15,23,42,0.9)' : 'rgba(255,255,255,0.9)',
            backdropFilter: 'blur(20px)',
            borderBottom: mode === 'dark' ? '1px solid rgba(255,255,255,0.06)' : '1px solid rgba(0,0,0,0.06)',
          },
        },
      },
      MuiChip: {
        styleOverrides: {
          root: { fontWeight: 600, borderRadius: 6, fontSize: '0.7rem' },
          sizeSmall: { height: 20, fontSize: '0.68rem', '& .MuiChip-label': { paddingLeft: 6, paddingRight: 6 } },
        },
      },
      MuiTableCell: {
        styleOverrides: {
          root: { borderColor: mode === 'dark' ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)', fontSize: '0.76rem', padding: '6px 10px' },
        },
      },
      // Compact DataGrid cell & header spacing so all columns and Action buttons fit on standard laptop screens without horizontal scrolling
      MuiDataGrid: {
        defaultProps: {
          density: 'compact',
        },
        styleOverrides: {
          root: {
            fontSize: '0.76rem',
            '& .MuiDataGrid-cell': {
              paddingLeft: 5,
              paddingRight: 5,
              fontSize: '0.75rem',
              display: 'flex',
              alignItems: 'center',
            },
            '& .MuiDataGrid-cell .MuiTypography-root': {
              fontSize: '0.75rem',
              lineHeight: 1.2,
            },
            '& .MuiDataGrid-columnHeader': {
              paddingLeft: 5,
              paddingRight: 5,
            },
            '& .MuiDataGrid-columnHeaderTitle': {
              fontWeight: 700,
              fontSize: '0.73rem',
              lineHeight: 1.15,
            },
            '& .MuiDataGrid-footerContainer': {
              minHeight: 36,
              maxHeight: 36,
              '& .MuiTablePagination-root, & .MuiTablePagination-selectLabel, & .MuiTablePagination-displayedRows': {
                fontSize: '0.73rem',
              },
            },
            '& .MuiDataGrid-cellCheckbox, & .MuiDataGrid-columnHeaderCheckbox': {
              width: '34px !important',
              minWidth: '34px !important',
              maxWidth: '34px !important',
              paddingLeft: 2,
              paddingRight: 2,
            },
            '& .MuiDataGrid-cell[data-field="actions"], & .MuiDataGrid-columnHeader[data-field="actions"]': {
              position: 'sticky',
              right: 0,
              zIndex: 2,
              backgroundColor: mode === 'dark' ? '#1E293B' : '#FFFFFF',
              boxShadow: mode === 'dark' ? '-2px 0 6px rgba(0,0,0,0.35)' : '-2px 0 6px rgba(15,23,42,0.05)',
            },
          },
        },
      },
    } as any,
  });
