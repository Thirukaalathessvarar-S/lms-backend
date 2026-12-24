export enum SampleDatabase {
  Trades = 'trades',
  Stocks = 'stocks',
  Customers = 'customers',
}

export type DatasetTable = {
  name: string;
  columns: string[];
  rows: (string | number)[][];
};

// Ready-made tables for SQL questions. They are read only: changing a row here
// would make the expected answers of existing questions wrong.
export const SAMPLE_DATABASES: Record<SampleDatabase, DatasetTable> = {
  [SampleDatabase.Trades]: {
    name: 'trades',
    columns: [
      'id',
      'customer_id',
      'symbol',
      'side',
      'quantity',
      'price',
      'traded_on',
    ],
    rows: [
      [1, 1, 'INFY', 'buy', 10, 1480.5, '2026-01-05'],
      [2, 2, 'TCS', 'buy', 5, 3890, '2026-01-05'],
      [3, 1, 'INFY', 'sell', 4, 1512.25, '2026-01-09'],
      [4, 3, 'HDFCBANK', 'buy', 20, 1645.75, '2026-01-12'],
      [5, 4, 'RELIANCE', 'buy', 8, 2875, '2026-01-14'],
      [6, 2, 'TCS', 'sell', 5, 3954.5, '2026-01-20'],
      [7, 5, 'ITC', 'buy', 100, 452.1, '2026-02-02'],
      [8, 3, 'HDFCBANK', 'sell', 10, 1698, '2026-02-03'],
      [9, 1, 'RELIANCE', 'buy', 6, 2910.4, '2026-02-10'],
      [10, 4, 'INFY', 'buy', 12, 1525, '2026-02-11'],
      [11, 5, 'ITC', 'sell', 40, 460.8, '2026-02-18'],
      [12, 2, 'HDFCBANK', 'buy', 15, 1702.3, '2026-02-24'],
    ],
  },
  [SampleDatabase.Stocks]: {
    name: 'stocks',
    columns: ['symbol', 'company', 'sector', 'price', 'dividend_percent'],
    rows: [
      ['INFY', 'Infosys', 'IT', 1530.25, 2.4],
      ['TCS', 'Tata Consultancy Services', 'IT', 3960, 1.9],
      ['WIPRO', 'Wipro', 'IT', 512.6, 0.2],
      ['HDFCBANK', 'HDFC Bank', 'Banking', 1702.3, 1.1],
      ['ICICIBANK', 'ICICI Bank', 'Banking', 1105.45, 0.9],
      ['SBIN', 'State Bank of India', 'Banking', 765.8, 1.8],
      ['RELIANCE', 'Reliance Industries', 'Energy', 2925, 0.3],
      ['ONGC', 'Oil and Natural Gas Corporation', 'Energy', 268.35, 4.6],
      ['ITC', 'ITC', 'Consumer goods', 460.8, 3.4],
      ['HINDUNILVR', 'Hindustan Unilever', 'Consumer goods', 2410, 1.7],
    ],
  },
  [SampleDatabase.Customers]: {
    name: 'customers',
    columns: ['id', 'name', 'city', 'joined_on', 'balance'],
    rows: [
      [1, 'Asha', 'Chennai', '2025-03-14', 52000],
      [2, 'Ravi', 'Mumbai', '2025-04-02', 118500.5],
      [3, 'Meena', 'Delhi', '2025-04-28', 34000],
      [4, 'Karthik', 'Chennai', '2025-06-11', 87500],
      [5, 'Farah', 'Hyderabad', '2025-07-19', 9200.75],
      [6, 'Joseph', 'Kochi', '2025-09-01', 0],
      [7, 'Priya', 'Mumbai', '2025-11-23', 64000],
      [8, 'Vikram', 'Delhi', '2026-01-08', 21500],
    ],
  },
};
