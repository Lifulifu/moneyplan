import { useColorScheme } from '@mui/material/styles';
import { seriesColors } from '../../theme';

export function useSeriesColors() {
  const { mode, systemMode } = useColorScheme();
  const dark = (mode === 'system' ? systemMode : mode) === 'dark';
  return dark ? seriesColors.dark : seriesColors.light;
}
