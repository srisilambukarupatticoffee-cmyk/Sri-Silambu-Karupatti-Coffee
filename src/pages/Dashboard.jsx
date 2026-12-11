import { useState, useMemo, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { db } from '../utils/db';
import { usePopup } from '../contexts/PopupContext';
import {
  BarChart, Bar, LineChart, Line, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend
} from 'recharts';
import { 
  LuTrendingUp, LuTrendingDown, LuShoppingCart, LuTicket, 
  LuWallet, LuPackage, LuCheck, LuTriangleAlert, LuTrash2, LuPrinter,
  LuRefreshCw, LuChartBar, LuArrowUpRight, LuX
} from 'react-icons/lu';
import './Pages.css';

const COLORS = ['#582c5a', '#eaa221', '#7a3e7d', '#94a3b8', '#10b981', '#ef4444', '#b67bd4'];

export default function Dashboard() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { showConfirm, showAlert } = usePopup();
  const [period, setPeriod] = useState('month');
  const [trendType, setTrendType] = useState('line');
  const [trendMetric, setTrendMetric] = useState('total');
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [stockPanel, setStockPanel] = useState(null); // null | 'all' | 'high' | 'low'
  const [loading, setLoading] = useState(true);
  
  const [sales, setSales] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [tokens, setTokens] = useState([]);
  const [products, setProducts] = useState([]);
  const [settings, setSettings] = useState({});

  useEffect(() => {
    loadAllData();
  }, []);

  const loadAllData = async () => {
    setLoading(true);
    try {
      const [s, e, t_data, p, setts] = await Promise.all([
        db.getAll('sales'),
        db.getAll('expenses'),
        db.getAll('tokens'),
        db.getAll('products'),
        db.getAll('settings').then(res => res[0] || {}),
      ]);
      setSales(s);
      setExpenses(e);
      setTokens(t_data);
      setProducts(p);
      setSettings(setts);
    } catch (error) {
      console.error('Failed to load dashboard data:', error);
    } finally {
      setLoading(false);
    }
  };

  const dashboardStats = useMemo(() => {
    const now = new Date();
    const todayStr = now.toISOString().split('T')[0];
    const monthStr = now.toISOString().slice(0, 7);

    const todaySales = sales.filter(s => s.date?.startsWith(todayStr));
    const monthSales = sales.filter(s => s.date?.startsWith(monthStr));
    const todayExpenses = expenses.filter(e => e.date?.startsWith(todayStr));
    const monthExpenses = expenses.filter(e => e.date?.startsWith(monthStr));
    const todayTokens = tokens.filter(tk => tk.date?.startsWith(todayStr));
    const monthTokens = tokens.filter(tk => tk.date?.startsWith(monthStr));

    const sumTotal = (arr) => arr.reduce((s, i) => s + (i.total || 0), 0);
    const sumAmount = (arr) => arr.reduce((s, i) => s + (i.amount || 0), 0);
    const sumCost = (arr) => arr.reduce((s, i) => s + (i.totalCost || 0), 0);

    const todayRevenue = sumTotal(todaySales);
    const monthRevenue = sumTotal(monthSales);
    const todayExpenseTotal = sumAmount(todayExpenses);
    const monthExpenseTotal = sumAmount(monthExpenses);
    const todayCost = sumCost(todaySales);
    const monthCost = sumCost(monthSales);
    const todayProfit = todayRevenue - todayExpenseTotal - todayCost;
    const monthProfit = monthRevenue - monthExpenseTotal - monthCost;
    const todayTokenRevenue = sumTotal(todayTokens);
    const monthTokenRevenue = sumTotal(monthTokens);

    const totalItems = products.length;
    const highStock = products.filter(p => p.stock > 30).length;
    const lowStock = products.filter(p => p.stock <= 10).length;

    const categorySales = {};
    const currentSales = period === 'all' ? sales : (period === 'today' ? todaySales : monthSales);
    currentSales.forEach(s => {
      (s.items || []).forEach(item => {
        const cat = item.category || 'Other';
        categorySales[cat] = (categorySales[cat] || 0) + (item.sellingPrice * item.qty);
      });
    });
    const categoryData = Object.entries(categorySales).map(([name, value]) => ({ name, value }));

    const dailySales = {};
    const trendSource = period === 'all' ? sales : monthSales;
    trendSource.forEach(s => {
      const dateKey = s.date?.split('T')[0];
      if (!dateKey) return;
      if (!dailySales[dateKey]) dailySales[dateKey] = { dateKey, total: 0, orders: 0 };
      dailySales[dateKey].total += (s.total || 0);
      dailySales[dateKey].orders += 1;
    });
    const dailyData = Object.values(dailySales)
      .sort((a, b) => a.dateKey.localeCompare(b.dateKey))
      .map(d => ({
        day: d.dateKey.slice(5), // MM-DD
        total: d.total,
        orders: d.orders,
      }));

    const productSales = {};
    currentSales.forEach(s => {
      (s.items || []).forEach(item => {
        if (selectedCategory && (item.category || 'Other') !== selectedCategory) return;
        productSales[item.name] = (productSales[item.name] || 0) + item.qty;
      });
    });
    const topProducts = Object.entries(productSales)
      .map(([name, qty]) => ({ name, qty }))
      .sort((a, b) => b.qty - a.qty)
      .slice(0, 5);

    const paymentModes = {};
    currentSales.forEach(s => {
      const mode = s.paymentMode || 'Cash';
      paymentModes[mode] = (paymentModes[mode] || 0) + (s.total || 0);
    });
    const paymentTotal = Object.values(paymentModes).reduce((a, b) => a + b, 0) || 1;
    const paymentBreakdown = Object.entries(paymentModes).map(([mode, amount]) => ({
      mode,
      amount,
      pct: Math.round((amount / paymentTotal) * 100),
    }));

    const currentTokens = period === 'all' ? tokens : (period === 'today' ? todayTokens : monthTokens);
    const tokenByCategory = {};
    currentTokens.forEach(tk => {
      const cat = tk.category || 'Other';
      if (!tokenByCategory[cat]) tokenByCategory[cat] = { count: 0, revenue: 0 };
      tokenByCategory[cat].count += (tk.qty || 1);
      tokenByCategory[cat].revenue += (tk.total || 0);
    });
    const tokenData = Object.entries(tokenByCategory).map(([name, d]) => ({
      name, count: d.count, revenue: d.revenue
    }));

    return {
      todayRevenue, monthRevenue,
      todayExpenseTotal, monthExpenseTotal,
      todayProfit, monthProfit,
      todayTokenRevenue, monthTokenRevenue,
      todayTokenCount: todayTokens.reduce((s, tk) => s + (tk.qty || 1), 0),
      monthTokenCount: monthTokens.reduce((s, tk) => s + (tk.qty || 1), 0),
      todaySalesCount: todaySales.length,
      monthSalesCount: monthSales.length,
      totalItems, highStock, lowStock,
      categoryData, dailyData, topProducts, tokenData, paymentBreakdown,
      todaySales, todayTokens
    };
  }, [period, sales, expenses, tokens, products, selectedCategory]);

  const data = dashboardStats;

  const handlePrintDaySummary = () => {
    const shopName = settings.shopName || 'Sri Silambu Karupatti Coffee';
    const itemsSummary = {};
    data.todaySales.forEach(s => {
      s.items.forEach(item => {
        if (!itemsSummary[item.name]) itemsSummary[item.name] = { qty: 0, total: 0 };
        itemsSummary[item.name].qty += item.qty;
        itemsSummary[item.name].total += (item.sellingPrice * item.qty);
      });
    });

    data.todayTokens.forEach(tk => {
      const name = `${tk.type || tk.category} (Token)`;
      if (!itemsSummary[name]) itemsSummary[name] = { qty: 0, total: 0 };
      itemsSummary[name].qty += tk.qty;
      itemsSummary[name].total += (tk.total || 0);
    });

    const printWindow = window.open('', '_blank', 'width=380,height=800');
    const address = settings.address || '';

    printWindow.document.write(`
      <html>
      <head><title>${t('dashboard.day_close')}</title>
      <style>
        @page { margin: 0; }
        body { 
          font-family: 'Inter', -apple-system, sans-serif; 
          width: 285px; 
          margin: 0 auto; 
          padding: 8mm 2mm 15mm 2mm; 
          font-size: 13px; 
          line-height: 1.4;
          color: #000;
          font-weight: 500;
        }
        .center { text-align: center; }
        .bold { font-weight: 800; }
        .line { border-top: 2px solid #000; margin: 8px 0; }
        .dashed-line { border-top: 1px dashed #000; margin: 8px 0; }
        .grid { display: grid; grid-template-columns: 1fr 45px 75px; gap: 5px; align-items: start; }
        .row { display: flex; justify-content: space-between; margin: 4px 0; }
        .text-center { text-align: center; }
        .text-right { text-align: right; }
        h2 { margin: 5px 0; font-size: 18px; font-weight: 800; text-transform: uppercase; }
        p { margin: 3px 0; white-space: pre-line; }
      </style>
      </head>
      <body>
        <div class="center">
          <h2 class="bold">${shopName}</h2>
          <div style="font-size: 11px; margin-bottom: 5px; white-space: pre-line; font-weight: 700;">${address}</div>
          <div class="line"></div>
          <h2 class="bold" style="text-decoration: underline; font-size: 16px;">${t('dashboard.day_close').toUpperCase()}</h2>
          <p class="bold">${t('common.date')}: ${new Date().toLocaleDateString()}</p>
          <p class="bold">Time: ${new Date().toLocaleTimeString()}</p>
        </div>
        <div class="line"></div>
        <div class="grid bold"><span>Item</span><span class="text-center">Qty</span><span class="text-right">Amt</span></div>
        <div class="line"></div>
        ${Object.entries(itemsSummary).map(([name, d]) => `
          <div class="grid">
            <span>${name}</span>
            <span class="text-center">${d.qty.toFixed(d.qty % 1 === 0 ? 0 : 2)}</span>
            <span class="text-right">₹${d.total.toFixed(2)}</span>
          </div>
        `).join('')}
        <div class="dashed-line"></div>
        <div class="row bold"><span>SALES REVENUE</span><span>₹${data.todayRevenue.toFixed(2)}</span></div>
        <div class="row bold"><span>TOKEN REVENUE</span><span>₹${data.todayTokenRevenue.toFixed(2)}</span></div>
        <div class="line"></div>
        <div class="row bold" style="font-size: 16px; margin-top: 5px;">
          <span>GRAND TOTAL</span><span>₹${(data.todayRevenue + data.todayTokenRevenue).toFixed(2)}</span>
        </div>
        <div class="line"></div>
        <div class="row"><span>Total Expenses</span><span>-₹${data.todayExpenseTotal.toFixed(2)}</span></div>
        <div class="row bold" style="font-size: 15px; margin-top: 5px;">
          <span>NET CASH</span><span>₹${(data.todayRevenue + data.todayTokenRevenue - data.todayExpenseTotal).toFixed(2)}</span>
        </div>
        <div class="line"></div>
        <div class="center" style="margin-top: 20px;"><p class="bold">-- End of Summary --</p></div>
        <div style="height: 30px;"></div>
      </body>
      </html>
    `);
    printWindow.document.close();
    setTimeout(() => {
      printWindow.print();
      printWindow.close();
    }, 500);
  };

  const handlePrintMonthSummary = () => {
    const shopName = settings.shopName || 'Sri Silambu Karupatti Coffee';
    const monthStr = new Date().toISOString().slice(0, 7);
    const mSales = sales.filter(s => s.date?.startsWith(monthStr));
    const mTokens = tokens.filter(tk => tk.date?.startsWith(monthStr));
    
    const itemsSummary = {};
    mSales.forEach(s => {
      (s.items || []).forEach(item => {
        if (!itemsSummary[item.name]) itemsSummary[item.name] = { qty: 0, total: 0 };
        itemsSummary[item.name].qty += item.qty;
        itemsSummary[item.name].total += (item.sellingPrice * item.qty);
      });
    });

    mTokens.forEach(tk => {
      const name = `${tk.type || tk.category} (Token)`;
      if (!itemsSummary[name]) itemsSummary[name] = { qty: 0, total: 0 };
      itemsSummary[name].qty += tk.qty;
      itemsSummary[name].total += (tk.total || 0);
    });

    const mRevenue = mSales.reduce((s, i) => s + (i.total || 0), 0);
    const mTokenRevenue = mTokens.reduce((s, i) => s + (i.total || 0), 0);
    const mExpenseTotal = expenses.filter(e => e.date?.startsWith(monthStr)).reduce((s, i) => s + (i.amount || 0), 0);

    const printWindow = window.open('', '_blank', 'width=1000,height=800');
    const address = settings.address || '';

    printWindow.document.write(`
      <html>
      <head><title>${t('dashboard.month_summary')} - ${monthStr}</title>
      <style>
        @page { size: A4; margin: 20mm; }
        body { 
          font-family: 'Inter', -apple-system, sans-serif; 
          margin: 0; 
          padding: 0; 
          font-size: 12px; 
          line-height: 1.5;
          color: #333;
        }
        .header { text-align: center; margin-bottom: 30px; border-bottom: 2px solid #000; padding-bottom: 10px; }
        .header h1 { margin: 0; font-size: 24px; color: #000; }
        .report-info { display: flex; justify-content: space-between; margin-bottom: 20px; font-weight: 600; }
        
        table { width: 100%; border-collapse: collapse; margin-bottom: 20px; }
        th { background: #f4f4f4; border: 1px solid #ddd; padding: 8px; text-align: left; }
        td { border: 1px solid #ddd; padding: 8px; }
        .text-right { text-align: right; }
        .text-center { text-align: center; }
        
        .section-title { font-size: 16px; font-weight: 800; margin: 20px 0 10px 0; border-bottom: 1px solid #eee; padding-bottom: 5px; color: #000; text-transform: uppercase; }
        
        .summary-box { display: flex; justify-content: flex-end; }
        .summary-table { width: 300px; }
        .summary-table td { border: none; padding: 4px 8px; }
        .summary-table .total-row { font-weight: 800; font-size: 14px; border-top: 2px solid #000; }
        
        .footer { margin-top: 50px; text-align: center; font-size: 10px; color: #999; }
      </style>
      </head>
      <body>
        <div class="header">
          <h1>${shopName}</h1>
          <p>${address}</p>
        </div>
        
        <div class="report-info">
          <span>REPORT: ${t('dashboard.month_summary').toUpperCase()}</span>
          <span>MONTH: ${new Date().toLocaleString('default', { month: 'long', year: 'numeric' })}</span>
          <span>DATE: ${new Date().toLocaleDateString()}</span>
        </div>

        <div class="section-title">Item-wise Sales Summary</div>
        <table>
          <thead>
            <tr>
              <th>Item Name</th>
              <th class="text-center">Quantity Sold</th>
              <th class="text-right">Total Amount</th>
            </tr>
          </thead>
          <tbody>
            ${Object.entries(itemsSummary).map(([name, d]) => `
              <tr>
                <td>${name}</td>
                <td class="text-center">${d.qty.toFixed(d.qty % 1 === 0 ? 0 : 2)}</td>
                <td class="text-right">₹${d.total.toFixed(2)}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>

        <div class="section-title">Detailed Sales Transactions</div>
        <table>
          <thead>
            <tr>
              <th>Date</th>
              <th>Bill ID</th>
              <th>Customer</th>
              <th>Payment</th>
              <th class="text-right">Amount</th>
            </tr>
          </thead>
          <tbody>
            ${mSales.sort((a,b) => new Date(a.date) - new Date(b.date)).map(s => `
              <tr>
                <td>${new Date(s.date).toLocaleDateString()} ${new Date(s.date).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</td>
                <td>${s.id.slice(0,8).toUpperCase()}</td>
                <td>${s.customerName}</td>
                <td>${s.paymentMode}</td>
                <td class="text-right">₹${(s.total || 0).toFixed(2)}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>

        <div class="summary-box">
          <table class="summary-table">
            <tr><td>Total Sales Revenue</td><td class="text-right">₹${mRevenue.toFixed(2)}</td></tr>
            <tr><td>Total Token Revenue</td><td class="text-right">₹${mTokenRevenue.toFixed(2)}</td></tr>
            <tr><td>Total Expenses</td><td class="text-right">-₹${mExpenseTotal.toFixed(2)}</td></tr>
            <tr class="total-row"><td>NET CASH</td><td class="text-right">₹${(mRevenue + mTokenRevenue - mExpenseTotal).toFixed(2)}</td></tr>
          </table>
        </div>

        <div class="footer">
          <p>Generated by Sri Silambu POS System</p>
        </div>
      </body>
      </html>
    `);
    printWindow.document.close();
    setTimeout(() => {
      printWindow.print();
    }, 500);
  };

  const handleWipeData = async () => {
    const confirmed = await showConfirm({
      title: t('dashboard.wipe_confirm_title'),
      message: t('dashboard.wipe_confirm_subtitle'),
      variant: 'danger',
      confirmText: t('dashboard.wipe_all_records'),
      cancelText: t('common.cancel'),
    });
    if (!confirmed) return;
    setLoading(true);
    try {
      await db.clearTransactions();
      await loadAllData();
      await showAlert({
        title: 'Records Cleared',
        message: 'All sales, tokens, and expense records have been cleared.',
        variant: 'success',
      });
    } catch (err) {
      await showAlert({
        title: 'Wipe Failed',
        message: err.message,
        variant: 'danger',
      });
    } finally {
      setLoading(false);
    }
  };

  const sumTotal = (arr) => arr.reduce((s, i) => s + (i.total || 0), 0);
  const sumAmount = (arr) => arr.reduce((s, i) => s + (i.amount || 0), 0);
  const sumCost = (arr) => arr.reduce((s, i) => s + (i.totalCost || 0), 0);

  const currentRevenue = period === 'all' ? sumTotal(sales) : (period === 'today' ? data.todayRevenue : data.monthRevenue);
  const currentExpenses = period === 'all' ? sumAmount(expenses) : (period === 'today' ? data.todayExpenseTotal : data.monthExpenseTotal);
  const currentProfit = period === 'all'
    ? (sumTotal(sales) - sumAmount(expenses) - sumCost(sales))
    : (period === 'today' ? data.todayProfit : data.monthProfit);

  const stockPanelItems = useMemo(() => {
    if (!stockPanel) return [];
    if (stockPanel === 'low') return products.filter(p => p.stock <= 10).sort((a, b) => a.stock - b.stock);
    if (stockPanel === 'high') return products.filter(p => p.stock > 30).sort((a, b) => b.stock - a.stock);
    return [...products].sort((a, b) => a.stock - b.stock);
  }, [stockPanel, products]);

  const kpis = [
    {
      label: t('dashboard.today_sales'),
      value: `₹${currentRevenue.toLocaleString()}`,
      sub: `${period === 'all' ? sales.length : (period === 'today' ? data.todaySalesCount : data.monthSalesCount)} ${t('dashboard.orders')}`,
      icon: <LuShoppingCart />,
      color: '#582c5a',
      onClick: () => navigate('/sales'),
      hint: 'View Sales',
    },
    {
      label: t('common.expenses'),
      value: `₹${currentExpenses.toLocaleString()}`,
      icon: <LuWallet />,
      color: '#ef4444',
      onClick: () => navigate('/expenses'),
      hint: 'View Expenses',
    },
    {
      label: t('dashboard.net_profit'),
      value: `₹${currentProfit.toLocaleString()}`,
      icon: currentProfit >= 0 ? <LuTrendingUp /> : <LuTrendingDown />,
      color: currentProfit >= 0 ? '#10b981' : '#ef4444',
      onClick: () => showAlert({
        title: t('dashboard.net_profit'),
        message: `Revenue: ₹${currentRevenue.toLocaleString()} • Expenses: ₹${currentExpenses.toLocaleString()} • Net: ₹${currentProfit.toLocaleString()}`,
        variant: currentProfit >= 0 ? 'success' : 'warning',
      }),
      hint: 'Breakdown',
    },
    {
      label: t('dashboard.token_revenue'),
      value: `₹${(period === 'all' ? sumTotal(tokens) : (period === 'today' ? data.todayTokenRevenue : data.monthTokenRevenue)).toLocaleString()}`,
      sub: `${period === 'all' ? tokens.reduce((s,tk) => s+(tk.qty||1), 0) : (period === 'today' ? data.todayTokenCount : data.monthTokenCount)} ${t('dashboard.tokens')}`,
      icon: <LuTicket />,
      color: '#eaa221',
      onClick: () => navigate('/tokens'),
      hint: 'Open Tokens',
    },
    {
      label: t('dashboard.inventory_items'),
      value: data.totalItems,
      sub: t('dashboard.total_products'),
      icon: <LuPackage />,
      color: '#7a3e7d',
      active: stockPanel === 'all',
      onClick: () => setStockPanel(prev => prev === 'all' ? null : 'all'),
      hint: stockPanel === 'all' ? 'Hide List' : 'Inspect',
    },
    {
      label: t('dashboard.high_stock'),
      value: data.highStock,
      sub: t('dashboard.items_above_30'),
      icon: <LuCheck />,
      color: '#10b981',
      active: stockPanel === 'high',
      onClick: () => setStockPanel(prev => prev === 'high' ? null : 'high'),
      hint: stockPanel === 'high' ? 'Hide List' : 'Inspect',
    },
    {
      label: t('dashboard.low_stock'),
      value: data.lowStock,
      sub: t('dashboard.items_below_10'),
      icon: <LuTriangleAlert />,
      color: '#eaa221',
      active: stockPanel === 'low',
      onClick: () => setStockPanel(prev => prev === 'low' ? null : 'low'),
      hint: stockPanel === 'low' ? 'Hide List' : 'Inspect',
    },
  ];

  return (
    <div className="page">
      <div className="page-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
          <img src="/silambu_logo.png" alt="Logo" style={{ width: '48px', height: '48px', objectFit: 'contain', background: 'white', padding: '4px', borderRadius: '10px', boxShadow: 'var(--shadow-sm)' }} />
          <div>
            <h1 className="page-title">{t('dashboard.title')}</h1>
            <p className="page-subtitle">{t('dashboard.subtitle')}</p>
          </div>
        </div>
        <div className="dashboard-header-actions">
          <button className="btn btn-ghost" onClick={loadAllData} disabled={loading} title="Refresh live data">
            <LuRefreshCw className={loading ? 'spin-icon' : ''} />
          </button>
          <button className="btn btn-primary" onClick={handlePrintDaySummary}>
            <LuPrinter /> {t('dashboard.day_close')}
          </button>
          <button className="btn btn-outline" onClick={handlePrintMonthSummary}>
            <LuPrinter /> {t('dashboard.month_summary')}
          </button>
          <button className="btn btn-danger" onClick={handleWipeData}>
            <LuTrash2 /> {t('dashboard.wipe_transactions')}
          </button>
          <div className="period-toggle">
            <button className={period === 'today' ? 'active' : ''} onClick={() => setPeriod('today')}>{t('dashboard.today')}</button>
            <button className={period === 'month' ? 'active' : ''} onClick={() => setPeriod('month')}>{t('dashboard.this_month')}</button>
            <button className={period === 'all' ? 'active' : ''} onClick={() => setPeriod('all')}>{t('dashboard.all_time')}</button>
          </div>
        </div>
      </div>

      <div className="kpi-grid">
        {kpis.map((kpi, i) => (
          <button
            type="button"
            key={i}
            onClick={kpi.onClick}
            className={`kpi-card kpi-card--interactive ${kpi.active ? 'kpi-card--active' : ''}`}
            style={{ '--kpi-color': kpi.color }}
          >
            <div className="kpi-icon" style={{ background: kpi.color + '18', color: kpi.color }}>
              {kpi.icon}
            </div>
            <div className="kpi-body">
              <span className="kpi-label">{kpi.label}</span>
              <span className="kpi-value">{kpi.value}</span>
              {kpi.sub && <span className="kpi-sub">{kpi.sub}</span>}
            </div>
            <span className="kpi-hint">
              {kpi.hint} <LuArrowUpRight size={13} />
            </span>
          </button>
        ))}
      </div>

      {stockPanel && (
        <div className="chart-card dashboard-drilldown">
          <div className="dashboard-card-header">
            <h3 className="chart-title" style={{ margin: 0 }}>
              {stockPanel === 'low' ? t('dashboard.low_stock') : stockPanel === 'high' ? t('dashboard.high_stock') : t('dashboard.inventory_items')} ({stockPanelItems.length})
            </h3>
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
              <button className="btn btn-sm btn-primary" onClick={() => navigate('/inventory')}>
                Open Inventory <LuArrowUpRight size={14} />
              </button>
              <button className="btn btn-sm btn-ghost" onClick={() => setStockPanel(null)} aria-label="Close stock panel">
                <LuX size={16} />
              </button>
            </div>
          </div>
          {stockPanelItems.length > 0 ? (
            <div className="stock-chips-grid">
              {stockPanelItems.slice(0, 18).map(item => (
                <button
                  type="button"
                  key={item.id}
                  className={`stock-chip ${item.stock <= 10 ? 'stock-chip--low' : ''}`}
                  onClick={() => navigate('/inventory')}
                >
                  <span className="stock-chip-name">{item.name}</span>
                  <span className="stock-chip-qty">{item.stock} {item.unit}</span>
                </button>
              ))}
            </div>
          ) : (
            <div className="chart-empty">{t('dashboard.no_data')}</div>
          )}
        </div>
      )}

      {data.paymentBreakdown.length > 0 && (
        <div className="payment-strip">
          {data.paymentBreakdown.map((pm, idx) => (
            <button
              type="button"
              key={pm.mode}
              className="payment-pill"
              onClick={() => navigate('/sales')}
            >
              <span className="payment-pill-dot" style={{ background: COLORS[idx % COLORS.length] }} />
              <span className="payment-pill-mode">{pm.mode}</span>
              <strong className="payment-pill-val">₹{pm.amount.toLocaleString()}</strong>
              <span className="payment-pill-pct">{pm.pct}%</span>
            </button>
          ))}
        </div>
      )}

      <div className="charts-grid">
        <div className="chart-card span-2">
          <div className="dashboard-card-header">
            <h3 className="chart-title" style={{ margin: 0 }}>{t('dashboard.monthly_sales_trend')}</h3>
            <div className="dashboard-chart-controls">
              <div className="mini-toggle">
                <button
                  type="button"
                  className={trendMetric === 'total' ? 'active' : ''}
                  onClick={() => setTrendMetric('total')}
                >
                  ₹ Sales
                </button>
                <button
                  type="button"
                  className={trendMetric === 'orders' ? 'active' : ''}
                  onClick={() => setTrendMetric('orders')}
                >
                  # Orders
                </button>
              </div>
              <div className="mini-toggle">
                <button
                  type="button"
                  className={trendType === 'line' ? 'active' : ''}
                  onClick={() => setTrendType('line')}
                  title="Line chart"
                >
                  <LuTrendingUp size={15} />
                </button>
                <button
                  type="button"
                  className={trendType === 'bar' ? 'active' : ''}
                  onClick={() => setTrendType('bar')}
                  title="Bar chart"
                >
                  <LuChartBar size={15} />
                </button>
              </div>
            </div>
          </div>
          {data.dailyData.length > 0 ? (
            <ResponsiveContainer width="100%" height={280}>
              {trendType === 'line' ? (
                <LineChart data={data.dailyData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                  <XAxis dataKey="day" stroke="var(--text-tertiary)" fontSize={12} />
                  <YAxis stroke="var(--text-tertiary)" fontSize={12} />
                  <Tooltip
                    contentStyle={{
                      background: 'var(--bg-secondary)',
                      border: '1px solid var(--border)',
                      borderRadius: '10px',
                      color: 'var(--text-primary)'
                    }}
                    formatter={(val) => trendMetric === 'total' ? [`₹${val.toLocaleString()}`, 'Sales'] : [val, 'Orders']}
                  />
                  <Line type="monotone" dataKey={trendMetric} stroke="#582c5a" strokeWidth={2.5} dot={{ r: 4, fill: '#eaa221' }} activeDot={{ r: 6, fill: '#eaa221' }} />
                </LineChart>
              ) : (
                <BarChart data={data.dailyData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                  <XAxis dataKey="day" stroke="var(--text-tertiary)" fontSize={12} />
                  <YAxis stroke="var(--text-tertiary)" fontSize={12} />
                  <Tooltip
                    contentStyle={{
                      background: 'var(--bg-secondary)',
                      border: '1px solid var(--border)',
                      borderRadius: '10px',
                      color: 'var(--text-primary)'
                    }}
                    formatter={(val) => trendMetric === 'total' ? [`₹${val.toLocaleString()}`, 'Sales'] : [val, 'Orders']}
                  />
                  <Bar dataKey={trendMetric} fill="#582c5a" radius={[6, 6, 0, 0]} />
                </BarChart>
              )}
            </ResponsiveContainer>
          ) : (
            <div className="chart-empty">{t('dashboard.no_data')}</div>
          )}
        </div>

        <div className="chart-card">
          <div className="dashboard-card-header">
            <h3 className="chart-title" style={{ margin: 0 }}>{t('dashboard.sales_by_category')}</h3>
            {selectedCategory && (
              <button
                type="button"
                className="filter-clear-chip"
                onClick={() => setSelectedCategory(null)}
              >
                {selectedCategory} <LuX size={13} />
              </button>
            )}
          </div>
          {data.categoryData.length > 0 ? (
            <ResponsiveContainer width="100%" height={280}>
              <PieChart>
                <Pie
                  data={data.categoryData}
                  cx="50%"
                  cy="50%"
                  innerRadius={55}
                  outerRadius={90}
                  paddingAngle={4}
                  dataKey="value"
                  onClick={(entry) => setSelectedCategory(prev => prev === entry.name ? null : entry.name)}
                  style={{ cursor: 'pointer' }}
                >
                  {data.categoryData.map((entry, idx) => (
                    <Cell
                      key={idx}
                      fill={COLORS[idx % COLORS.length]}
                      opacity={selectedCategory && selectedCategory !== entry.name ? 0.35 : 1}
                    />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    background: 'var(--bg-secondary)',
                    border: '1px solid var(--border)',
                    borderRadius: '10px',
                    color: 'var(--text-primary)'
                  }}
                  formatter={(value) => `₹${value.toLocaleString()}`}
                />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <div className="chart-empty">{t('dashboard.no_data')}</div>
          )}
        </div>
      </div>

      <div className="charts-grid">
        <div className="chart-card">
          <div className="dashboard-card-header">
            <h3 className="chart-title" style={{ margin: 0 }}>
              {t('dashboard.top_products')} {selectedCategory ? `— ${selectedCategory}` : ''}
            </h3>
            {selectedCategory && (
              <button
                type="button"
                className="filter-clear-chip"
                onClick={() => setSelectedCategory(null)}
              >
                Clear <LuX size={13} />
              </button>
            )}
          </div>
          {data.topProducts.length > 0 ? (
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={data.topProducts} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis type="number" stroke="var(--text-tertiary)" fontSize={12} />
                <YAxis dataKey="name" type="category" width={110} stroke="var(--text-tertiary)" fontSize={11} />
                <Tooltip
                  contentStyle={{
                    background: 'var(--bg-secondary)',
                    border: '1px solid var(--border)',
                    borderRadius: '10px',
                    color: 'var(--text-primary)'
                  }}
                />
                <Bar dataKey="qty" fill="#eaa221" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="chart-empty">{t('dashboard.no_data')}</div>
          )}
        </div>

        <div className="chart-card">
          <h3 className="chart-title">{t('dashboard.token_summary')}</h3>
          {data.tokenData.length > 0 ? (
            <div className="token-summary-grid">
              {data.tokenData.map((tk, i) => (
                <button
                  type="button"
                  key={i}
                  onClick={() => navigate('/tokens')}
                  className="token-summary-card token-summary-card--interactive"
                  style={{ '--tk-color': COLORS[i % COLORS.length] }}
                >
                  <div className="token-summary-icon">🎟️</div>
                  <div className="token-summary-name">{tk.name}</div>
                  <div className="token-summary-count">{tk.count} {t('dashboard.tokens')}</div>
                  <div className="token-summary-rev">₹{tk.revenue.toLocaleString()}</div>
                </button>
              ))}
            </div>
          ) : (
            <div className="chart-empty">{t('dashboard.no_data')}</div>
          )}
        </div>
      </div>
    </div>
  );
}
