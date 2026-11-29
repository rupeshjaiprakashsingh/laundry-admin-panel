import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const pagesToVerify = [
  'src/pages/orders/OrdersPage.tsx',
  'src/pages/customers/CustomersPage.tsx',
  'src/pages/employees/EmployeesPage.tsx',
  'src/pages/pickups/PickupsPage.tsx',
  'src/pages/deliveries/DeliveriesPage.tsx',
  'src/pages/payments/PaymentsPage.tsx',
  'src/pages/laundry-shops/LaundryShopsPage.tsx',
  'src/pages/services/ServicesPage.tsx',
  'src/pages/pricing/PricingPage.tsx',
  'src/pages/coupons/CouponsPage.tsx',
];

test('all Admin Panel table pages use proportional flex columns and fit within standard laptop viewport width (<= 980px)', () => {
  for (const relPath of pagesToVerify) {
    const fullPath = path.resolve(process.cwd(), relPath);
    const content = fs.readFileSync(fullPath, 'utf8');

    // Extract only the primary columns: GridColDef[] = [ ... ]; block
    const colStart = content.indexOf('GridColDef[] = [');
    assert.ok(colStart !== -1, `GridColDef[] not found in ${relPath}`);
    const colEnd = content.indexOf('  ];', colStart);
    const colBlock = content.slice(colStart, colEnd !== -1 ? colEnd : colStart + 5000);

    assert.ok(colBlock.includes('flex:'), `${relPath} should use responsive flex columns`);

    // Sum all explicit minWidth values in the primary table column array
    const minWidths = [...colBlock.matchAll(/minWidth:\s*(\d+)/g)].map((m) => Number(m[1]));
    const totalMinWidth = minWidths.reduce((s, v) => s + v, 0);

    assert.ok(
      totalMinWidth <= 850,
      `${relPath} total minWidth (${totalMinWidth}px) exceeds 850px DPI-scaled laptop viewport budget`,
    );
  }
});

test('global theme & root HTML configure compact typography, compact DataGrid density, and sticky right actions column', () => {
  const themePath = path.resolve(process.cwd(), 'src/theme/theme.ts');
  const themeContent = fs.readFileSync(themePath, 'utf8');
  const htmlPath = path.resolve(process.cwd(), 'index.html');
  const htmlContent = fs.readFileSync(htmlPath, 'utf8');

  assert.ok(htmlContent.includes('html { font-size: 13.5px; }'), 'index.html must scale root font-size to 13.5px');
  assert.ok(themeContent.includes("density: 'compact'"), 'theme.ts must set MuiDataGrid default density to compact');
  assert.ok(themeContent.includes('MuiDataGrid'), 'theme.ts must configure MuiDataGrid overrides');
  assert.ok(
    themeContent.includes('data-field="actions"'),
    'theme.ts must pin the actions column sticky to the right edge',
  );
  assert.ok(themeContent.includes("position: 'sticky'"), 'actions column must use position: sticky');
});
