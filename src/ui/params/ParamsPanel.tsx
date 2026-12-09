import Casino from '@mui/icons-material/Casino';
import Event from '@mui/icons-material/Event';
import ExpandMore from '@mui/icons-material/ExpandMore';
import Home from '@mui/icons-material/Home';
import Payments from '@mui/icons-material/Payments';
import Person from '@mui/icons-material/Person';
import ReceiptLong from '@mui/icons-material/ReceiptLong';
import Savings from '@mui/icons-material/Savings';
import ShoppingCart from '@mui/icons-material/ShoppingCart';
import ShowChart from '@mui/icons-material/ShowChart';
import SwapHoriz from '@mui/icons-material/SwapHoriz';
import Accordion from '@mui/material/Accordion';
import AccordionDetails from '@mui/material/AccordionDetails';
import AccordionSummary from '@mui/material/AccordionSummary';
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import type { ComponentType } from 'react';
import { EventSection } from './Events';
import { AccountSection, AllocationSection, PensionSection } from './Investing';
import { BasicsSection, ExpenseSection, IncomeSection } from './Profile';
import { PropertySection } from './Property';
import { RandomSection } from './Random';
import { TaxSection } from './Tax';

const sections: { title: string; Icon: typeof Person; Body: ComponentType }[] = [
  { title: '基本資料', Icon: Person, Body: BasicsSection },
  { title: '收入', Icon: Payments, Body: IncomeSection },
  { title: '稅與保險', Icon: ReceiptLong, Body: TaxSection },
  { title: '開銷', Icon: ShoppingCart, Body: ExpenseSection },
  { title: '投資部位', Icon: ShowChart, Body: AccountSection },
  { title: '資金分配', Icon: SwapHoriz, Body: AllocationSection },
  { title: '房產與房貸', Icon: Home, Body: PropertySection },
  { title: '勞退', Icon: Savings, Body: PensionSection },
  { title: '一次性事件與壓力測試', Icon: Event, Body: EventSection },
  { title: '隨機報酬', Icon: Casino, Body: RandomSection },
];

export function ParamsPanel() {
  return (
    <Box sx={{ p: { xs: 1, md: 2 } }}>
      {sections.map(({ title, Icon, Body }, i) => (
        <Accordion key={title} defaultExpanded={i === 0} disableGutters slotProps={{ transition: { unmountOnExit: true } }}>
          <AccordionSummary expandIcon={<ExpandMore />}>
            <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
              <Icon fontSize="small" color="action" />
              <Typography variant="subtitle2" component="span">
                {title}
              </Typography>
            </Stack>
          </AccordionSummary>
          <AccordionDetails>
            <Body />
          </AccordionDetails>
        </Accordion>
      ))}
    </Box>
  );
}
