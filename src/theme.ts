import { zhTW } from '@mui/material/locale';
import { createTheme } from '@mui/material/styles';
import { zhTW as dataGridZhTW } from '@mui/x-data-grid/locales';

export const theme = createTheme(
  {
    cssVariables: { colorSchemeSelector: 'class' },
    colorSchemes: { light: true, dark: true },
    typography: {
      fontFamily: 'Roboto, "Noto Sans TC", "PingFang TC", "Microsoft JhengHei", sans-serif',
    },
    components: {
      MuiTextField: { defaultProps: { size: 'small', fullWidth: true } },
      MuiSelect: { defaultProps: { size: 'small' } },
      MuiFormControl: { defaultProps: { size: 'small', fullWidth: true } },
    },
  },
  zhTW,
  dataGridZhTW,
);

// 圖表分類色，淺色與深色各自驗證過，順序固定。
export const seriesColors = {
  light: ['#2a78d6', '#eb6834', '#1baf7a', '#eda100', '#e87ba4', '#008300', '#6250d6', '#e34948'],
  dark: ['#3987e5', '#d95926', '#199e70', '#c98500', '#d55181', '#008300', '#9085e9', '#e66767'],
};
