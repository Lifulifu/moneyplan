import AccountBalanceWallet from '@mui/icons-material/AccountBalanceWallet';
import ContentCopy from '@mui/icons-material/ContentCopy';
import DarkMode from '@mui/icons-material/DarkMode';
import DeleteOutlined from '@mui/icons-material/DeleteOutlined';
import FileDownload from '@mui/icons-material/FileDownload';
import FileUpload from '@mui/icons-material/FileUpload';
import LightMode from '@mui/icons-material/LightMode';
import ShowChart from '@mui/icons-material/ShowChart';
import TableChart from '@mui/icons-material/TableChart';
import Tune from '@mui/icons-material/Tune';
import AppBar from '@mui/material/AppBar';
import BottomNavigation from '@mui/material/BottomNavigation';
import BottomNavigationAction from '@mui/material/BottomNavigationAction';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogTitle from '@mui/material/DialogTitle';
import IconButton from '@mui/material/IconButton';
import MenuItem from '@mui/material/MenuItem';
import Paper from '@mui/material/Paper';
import Select from '@mui/material/Select';
import Snackbar from '@mui/material/Snackbar';
import { useColorScheme, useTheme } from '@mui/material/styles';
import Toolbar from '@mui/material/Toolbar';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import useMediaQuery from '@mui/material/useMediaQuery';
import { useRef, useState } from 'react';
import { migrateScenario } from '../model/migrate';
import { exportSchema } from '../model/schema';
import { useStore } from '../state/store';
import { useSimulation } from '../state/useSimulation';
import { ParamsPanel } from './params/ParamsPanel';
import { ChartView, ResultsPanel, TableView } from './results/ResultsPanel';

function ScenarioActions() {
  const scenarios = useStore((s) => s.scenarios);
  const activeId = useStore((s) => s.activeId);
  const select = useStore((s) => s.select);
  const duplicate = useStore((s) => s.duplicate);
  const remove = useStore((s) => s.remove);
  const importAll = useStore((s) => s.importAll);
  const { mode, systemMode, setMode } = useColorScheme();
  const dark = (mode === 'system' ? systemMode : mode) === 'dark';
  const [confirming, setConfirming] = useState(false);
  const [message, setMessage] = useState('');
  const file = useRef<HTMLInputElement>(null);
  const active = scenarios.find((s) => s.id === activeId) ?? scenarios[0];

  const exportJson = () => {
    const blob = new Blob([JSON.stringify(scenarios, null, 2)], { type: 'application/json' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = 'moneyplan.json';
    link.click();
    URL.revokeObjectURL(link.href);
  };

  const importJson = async (input: File) => {
    try {
      const content: unknown = JSON.parse(await input.text());
      const parsed = exportSchema.safeParse(Array.isArray(content) ? content.map(migrateScenario) : content);
      if (parsed.success) {
        importAll(parsed.data);
        setMessage(`已匯入 ${parsed.data.length} 個情境`);
      } else {
        setMessage('匯入失敗：檔案內容不是這個計算機的情境格式');
      }
    } catch {
      setMessage('匯入失敗：無法讀取 JSON');
    }
  };

  return (
    <>
      <Select
        value={active.id}
        onChange={(event) => select(event.target.value)}
        aria-label="選擇情境"
        sx={{ minWidth: 0, maxWidth: { xs: 130, sm: 220 }, mr: 'auto', bgcolor: 'background.paper' }}
      >
        {scenarios.map((s) => (
          <MenuItem key={s.id} value={s.id}>
            {s.name}
          </MenuItem>
        ))}
      </Select>
      <Tooltip title="複製情境">
        <IconButton aria-label="複製情境" onClick={duplicate}>
          <ContentCopy />
        </IconButton>
      </Tooltip>
      <Tooltip title="刪除情境">
        <span>
          <IconButton aria-label="刪除情境" disabled={scenarios.length <= 1} onClick={() => setConfirming(true)}>
            <DeleteOutlined />
          </IconButton>
        </span>
      </Tooltip>
      <Tooltip title="匯入 JSON">
        <IconButton aria-label="匯入 JSON" onClick={() => file.current?.click()}>
          <FileUpload />
        </IconButton>
      </Tooltip>
      <Tooltip title="匯出 JSON">
        <IconButton aria-label="匯出 JSON" onClick={exportJson}>
          <FileDownload />
        </IconButton>
      </Tooltip>
      <Tooltip title={dark ? '切換淺色' : '切換深色'}>
        <IconButton aria-label={dark ? '切換淺色' : '切換深色'} onClick={() => setMode(dark ? 'light' : 'dark')}>
          {dark ? <LightMode /> : <DarkMode />}
        </IconButton>
      </Tooltip>
      <input
        ref={file}
        type="file"
        accept="application/json,.json"
        hidden
        onChange={(event) => {
          const input = event.target.files?.[0];
          if (input) void importJson(input);
          event.target.value = '';
        }}
      />
      <Dialog open={confirming} onClose={() => setConfirming(false)}>
        <DialogTitle>刪除情境</DialogTitle>
        <DialogContent>
          <DialogContentText>確定要刪除「{active.name}」嗎？這個動作無法復原。</DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirming(false)}>取消</Button>
          <Button
            color="error"
            onClick={() => {
              remove();
              setConfirming(false);
            }}
          >
            刪除
          </Button>
        </DialogActions>
      </Dialog>
      <Snackbar open={message !== ''} autoHideDuration={4000} onClose={() => setMessage('')} message={message} />
    </>
  );
}

export function App() {
  const theme = useTheme();
  const mobile = useMediaQuery(theme.breakpoints.down('md'));
  const sim = useSimulation();
  const [tab, setTab] = useState(0);

  return (
    <Box sx={{ height: '100dvh', display: 'flex', flexDirection: 'column', bgcolor: 'background.default' }}>
      <AppBar position="static" color="default" elevation={0} sx={{ borderBottom: 1, borderColor: 'divider' }}>
        <Toolbar variant="dense" sx={{ gap: 0.5, px: { xs: 1, sm: 2 } }}>
          <AccountBalanceWallet color="primary" sx={{ display: { xs: 'none', sm: 'block' } }} />
          <Typography variant="subtitle1" component="h1" sx={{ display: { xs: 'none', md: 'block' }, mx: 1, whiteSpace: 'nowrap' }}>
            財富自由計算機
          </Typography>
          <ScenarioActions />
        </Toolbar>
      </AppBar>
      {mobile ? (
        <>
          <Box sx={{ flexGrow: 1, overflow: 'auto', minHeight: 0 }}>
            {tab === 0 && <ParamsPanel />}
            {tab === 1 && (
              <Box sx={{ p: 1.5 }}>
                <ChartView sim={sim} chartHeight={340} />
              </Box>
            )}
            {tab === 2 && (
              <Box sx={{ p: 1.5 }}>
                <TableView sim={sim} height={560} />
              </Box>
            )}
          </Box>
          <Paper square elevation={3}>
            <BottomNavigation showLabels value={tab} onChange={(_, value) => setTab(value)}>
              <BottomNavigationAction label="參數" icon={<Tune />} />
              <BottomNavigationAction label="圖表" icon={<ShowChart />} />
              <BottomNavigationAction label="明細" icon={<TableChart />} />
            </BottomNavigation>
          </Paper>
        </>
      ) : (
        <Box sx={{ flexGrow: 1, display: 'flex', minHeight: 0 }}>
          <Box sx={{ width: '42%', minWidth: 420, maxWidth: 620, overflow: 'auto', borderRight: 1, borderColor: 'divider' }}>
            <ParamsPanel />
          </Box>
          <Box sx={{ flexGrow: 1, minWidth: 0, overflow: 'auto' }}>
            <ResultsPanel sim={sim} />
          </Box>
        </Box>
      )}
    </Box>
  );
}
