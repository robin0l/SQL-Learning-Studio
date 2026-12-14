// Deterministic, reproducible sample SQLite databases for Data & BI Analyst training

function mulberry32(seed: number): () => number {
  let a = seed;
  return function () {
    let t = (a += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function esc(val: string): string {
  return `'${val.replace(/'/g, "''")}'`;
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function addDays(baseIso: string, days: number): string {
  const d = new Date(`${baseIso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function buildSalesDbSql(): string {
  const rand = mulberry32(104729);
  const statements: string[] = [];

  statements.push(`
CREATE TABLE Categories (
  category_id INTEGER PRIMARY KEY AUTOINCREMENT,
  category_name TEXT NOT NULL UNIQUE,
  description TEXT
);

CREATE TABLE Products (
  product_id INTEGER PRIMARY KEY AUTOINCREMENT,
  product_name TEXT NOT NULL,
  category_id INTEGER NOT NULL,
  sku TEXT NOT NULL UNIQUE,
  unit_price REAL NOT NULL,
  cost_price REAL NOT NULL,
  stock_qty INTEGER NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 1,
  FOREIGN KEY (category_id) REFERENCES Categories(category_id)
);

CREATE TABLE Customers (
  customer_id INTEGER PRIMARY KEY AUTOINCREMENT,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  city TEXT NOT NULL,
  country TEXT NOT NULL,
  segment TEXT NOT NULL,
  signup_date TEXT NOT NULL
);

CREATE TABLE Orders (
  order_id INTEGER PRIMARY KEY AUTOINCREMENT,
  customer_id INTEGER NOT NULL,
  order_date TEXT NOT NULL,
  status TEXT NOT NULL,
  shipping_cost REAL NOT NULL DEFAULT 0,
  discount_pct REAL NOT NULL DEFAULT 0,
  sales_channel TEXT NOT NULL,
  FOREIGN KEY (customer_id) REFERENCES Customers(customer_id)
);

CREATE TABLE OrderDetails (
  order_detail_id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id INTEGER NOT NULL,
  product_id INTEGER NOT NULL,
  quantity INTEGER NOT NULL,
  unit_price REAL NOT NULL,
  FOREIGN KEY (order_id) REFERENCES Orders(order_id),
  FOREIGN KEY (product_id) REFERENCES Products(product_id)
);

CREATE TABLE Payments (
  payment_id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id INTEGER NOT NULL,
  payment_date TEXT NOT NULL,
  payment_method TEXT NOT NULL,
  amount REAL NOT NULL,
  payment_status TEXT NOT NULL,
  FOREIGN KEY (order_id) REFERENCES Orders(order_id)
);
`);

  const categories = [
    ['Laptops & Workstations', 'Portable computers and developer workstations'],
    ['Monitors & Displays', '4K monitors, ultrawides, and studio displays'],
    ['Audio & Headsets', 'Noise-canceling headphones and conference speakers'],
    ['Accessories & Docks', 'Thunderbolt docks, mechanical keyboards, mice'],
    ['Cloud Software', 'Annual productivity and analytics licenses'],
    ['Office Ergonomics', 'Standing desks, monitor arms, and task chairs'],
  ];

  categories.forEach(([name, desc]) => {
    statements.push(`INSERT INTO Categories (category_name, description) VALUES (${esc(name)}, ${esc(desc)});`);
  });

  const products: Array<[string, number, string, number, number, number, number]> = [
    ['ProBook 16 Workstation', 1, 'SKU-LAP-101', 1899.0, 1280.0, 34, 1],
    ['AeroSlim 14 Laptop', 1, 'SKU-LAP-102', 1249.0, 810.0, 58, 1],
    ['StudioBook Ultra 15', 1, 'SKU-LAP-103', 2299.0, 1520.0, 19, 1],
    ['DataLite Chromebook', 1, 'SKU-LAP-104', 549.0, 360.0, 82, 1],
    ['UltraSharp 32 4K Monitor', 2, 'SKU-MON-201', 799.0, 490.0, 41, 1],
    ['CurveView 34 Ultrawide', 2, 'SKU-MON-202', 949.0, 595.0, 27, 1],
    ['ProDisplay 27 QHD', 2, 'SKU-MON-203', 429.0, 260.0, 64, 1],
    ['Portable Dual Screen 15', 2, 'SKU-MON-204', 289.0, 170.0, 49, 0],
    ['QuietPro ANC Headset', 3, 'SKU-AUD-301', 299.0, 145.0, 95, 1],
    ['ClearMeet Speakerphone', 3, 'SKU-AUD-302', 179.0, 88.0, 72, 1],
    ['StudioMic USB-C', 3, 'SKU-AUD-303', 149.0, 72.0, 60, 1],
    ['AirBuds Work Edition', 3, 'SKU-AUD-304', 199.0, 96.0, 110, 1],
    ['ThunderDock Pro 12-Port', 4, 'SKU-ACC-401', 249.0, 118.0, 88, 1],
    ['TactileKey Mechanical KB', 4, 'SKU-ACC-402', 159.0, 74.0, 120, 1],
    ['ErgoTrack Wireless Mouse', 4, 'SKU-ACC-403', 89.0, 38.0, 150, 1],
    ['Braided USB4 Cable Pack', 4, 'SKU-ACC-404', 39.0, 12.0, 240, 1],
    ['BI Suite Annual Seat', 5, 'SKU-SW-501', 480.0, 45.0, 999, 1],
    ['SQL Team Vault License', 5, 'SKU-SW-502', 320.0, 30.0, 999, 1],
    ['Cloud Backup 2TB Plan', 5, 'SKU-SW-503', 120.0, 18.0, 999, 1],
    ['Data Connector Pack', 5, 'SKU-SW-504', 240.0, 25.0, 999, 0],
    ['RiseDesk Electric 60in', 6, 'SKU-ERG-601', 699.0, 410.0, 22, 1],
    ['FlexArm Dual Monitor Mount', 6, 'SKU-ERG-602', 169.0, 79.0, 55, 1],
    ['AeroMesh Task Chair', 6, 'SKU-ERG-603', 549.0, 310.0, 31, 1],
    ['Anti-Fatigue Standing Mat', 6, 'SKU-ERG-604', 69.0, 26.0, 94, 1],
  ];

  products.forEach(([name, catId, sku, price, cost, stock, active]) => {
    statements.push(
      `INSERT INTO Products (product_name, category_id, sku, unit_price, cost_price, stock_qty, is_active) VALUES (${esc(
        name
      )}, ${catId}, ${esc(sku)}, ${price}, ${cost}, ${stock}, ${active});`
    );
  });

  const firstNames = [
    'Hannah', 'Liam', 'Priya', 'Marcus', 'Elena', 'Noah', 'Sophia', 'Daniel',
    'Amara', 'Lucas', 'Chloe', 'Ethan', 'Maya', 'Oliver', 'Nadia', 'Benjamin',
    'Zara', 'Samuel', 'Isabella', 'Owen', 'Kavita', 'Julian', 'Freya', 'Gabriel',
    'Leila', 'Henry', 'Amina', 'Caleb', 'Sienna', 'Victor', 'Tessa', 'Rohan',
    'Claire', 'Mateo', 'Nora', 'Adrian', 'Ruby', 'Sebastian', 'Eva', 'Tariq',
  ];
  const lastNames = [
    'Bennett', 'Patel', 'OConnor', 'Chen', 'Kowalski', 'Morales', 'Singh', 'Wright',
    'Alvarez', 'Fischer', 'Nakamura', 'Brooks', 'Hassan', 'Walker', 'Jensen', 'Carter',
    'Sharma', 'Hughes', 'Novak', 'Foster', 'Kim', 'Mitchell', 'Weber', 'Rossi',
    'Diaz', 'Stewart', 'Mansour', 'Reed', 'Lindqvist', 'Bauer', 'Coleman', 'Nair',
    'Turner', 'Ortega', 'Price', 'Keller', 'Murphy', 'Laurent', 'Scott', 'Farooq',
  ];
  const geo = [
    ['London', 'United Kingdom'],
    ['Manchester', 'United Kingdom'],
    ['Austin', 'United States'],
    ['Seattle', 'United States'],
    ['Chicago', 'United States'],
    ['Toronto', 'Canada'],
    ['Berlin', 'Germany'],
    ['Munich', 'Germany'],
    ['Bengaluru', 'India'],
    ['Sydney', 'Australia'],
  ];
  const segments = ['Enterprise', 'SMB', 'Consumer'];

  for (let i = 0; i < 40; i++) {
    const fn = firstNames[i];
    const ln = lastNames[i];
    const fullName = `${fn} ${ln}`;
    const email = `${fn.toLowerCase()}.${ln.toLowerCase()}@example.com`;
    const [city, country] = geo[i % geo.length];
    const segment = segments[i % 3 === 0 ? 0 : i % 3 === 1 ? 1 : 2];
    const signupDayOffset = Math.floor(rand() * 340);
    const signupDate = addDays('2025-01-05', signupDayOffset);
    statements.push(
      `INSERT INTO Customers (full_name, email, city, country, segment, signup_date) VALUES (${esc(
        fullName
      )}, ${esc(email)}, ${esc(city)}, ${esc(country)}, ${esc(segment)}, ${esc(signupDate)});`
    );
  }

  const statuses = ['Completed', 'Completed', 'Completed', 'Completed', 'Shipped', 'Cancelled', 'Returned'];
  const channels = ['Web Direct', 'Partner Portal', 'Enterprise Sales', 'Mobile App'];
  const payMethods = ['Credit Card', 'Corporate Invoice', 'Bank Transfer', 'PayPal'];

  // Generate 135 orders spanning 2025-02 to 2026-11
  for (let orderId = 1; orderId <= 135; orderId++) {
    // Leave customers 37-40 with no orders so LEFT JOIN / anti-join & retention queries have realistic unmatched rows
    const custId = orderId <= 36 ? orderId : Math.floor(rand() * 32) + 1;
    const monthOffset = Math.floor(((orderId - 1) / 135) * 21);
    const year = 2025 + Math.floor((1 + monthOffset) / 12);
    const month = ((1 + monthOffset) % 12) + 1;
    const day = Math.floor(rand() * 27) + 1;
    const orderDate = `${year}-${pad2(month)}-${pad2(day)}`;
    const status = statuses[Math.floor(rand() * statuses.length)];
    const shipping = status === 'Cancelled' ? 0 : [0, 12.5, 19.0, 29.0][Math.floor(rand() * 4)];
    const discountPct = [0, 0, 0, 5, 10, 15][Math.floor(rand() * 6)];
    const channel = channels[Math.floor(rand() * channels.length)];

    statements.push(
      `INSERT INTO Orders (customer_id, order_date, status, shipping_cost, discount_pct, sales_channel) VALUES (${custId}, ${esc(
        orderDate
      )}, ${esc(status)}, ${shipping}, ${discountPct}, ${esc(channel)});`
    );

    const lineCount = Math.floor(rand() * 3) + 1;
    const usedProducts = new Set<number>();
    let orderSubtotal = 0;

    for (let l = 0; l < lineCount; l++) {
      let prodIdx = Math.floor(rand() * products.length);
      while (usedProducts.has(prodIdx)) {
        prodIdx = (prodIdx + 1) % products.length;
      }
      usedProducts.add(prodIdx);
      const productId = prodIdx + 1;
      const qty = Math.floor(rand() * 4) + 1;
      const unitPrice = products[prodIdx][3];
      orderSubtotal += qty * unitPrice;

      statements.push(
        `INSERT INTO OrderDetails (order_id, product_id, quantity, unit_price) VALUES (${orderId}, ${productId}, ${qty}, ${unitPrice});`
      );
    }

    const netAmount = Number((orderSubtotal * (1 - discountPct / 100) + shipping).toFixed(2));
    const payDate = addDays(orderDate, Math.floor(rand() * 3));
    const method = payMethods[Math.floor(rand() * payMethods.length)];
    const payStatus =
      status === 'Cancelled'
        ? 'Failed'
        : status === 'Returned'
        ? 'Refunded'
        : rand() < 0.92
        ? 'Paid'
        : 'Pending';

    statements.push(
      `INSERT INTO Payments (order_id, payment_date, payment_method, amount, payment_status) VALUES (${orderId}, ${esc(
        payDate
      )}, ${esc(method)}, ${netAmount}, ${esc(payStatus)});`
    );
  }

  statements.push(`
CREATE INDEX idx_orders_customer ON Orders(customer_id);
CREATE INDEX idx_orders_date ON Orders(order_date);
CREATE INDEX idx_orderdetails_order ON OrderDetails(order_id);
CREATE INDEX idx_orderdetails_product ON OrderDetails(product_id);
CREATE INDEX idx_payments_order ON Payments(order_id);

CREATE VIEW vw_OrderSummary AS
SELECT
  o.order_id,
  o.order_date,
  o.status,
  o.sales_channel,
  c.customer_id,
  c.full_name AS customer_name,
  c.country,
  c.segment,
  ROUND(SUM(od.quantity * od.unit_price) * (1.0 - o.discount_pct / 100.0) + o.shipping_cost, 2) AS order_total
FROM Orders o
JOIN Customers c ON o.customer_id = c.customer_id
JOIN OrderDetails od ON o.order_id = od.order_id
GROUP BY o.order_id;

CREATE VIEW vw_ProductRevenue AS
SELECT
  p.product_id,
  p.product_name,
  cat.category_name,
  SUM(od.quantity) AS units_sold,
  ROUND(SUM(od.quantity * od.unit_price), 2) AS gross_revenue,
  ROUND(SUM(od.quantity * (od.unit_price - p.cost_price)), 2) AS gross_margin
FROM Products p
JOIN Categories cat ON p.category_id = cat.category_id
LEFT JOIN OrderDetails od ON p.product_id = od.product_id
GROUP BY p.product_id;
`);

  return statements.join('\n');
}

export function buildHrDbSql(): string {
  const rand = mulberry32(209913);
  const statements: string[] = [];

  statements.push(`
CREATE TABLE Departments (
  department_id INTEGER PRIMARY KEY AUTOINCREMENT,
  department_name TEXT NOT NULL UNIQUE,
  location TEXT NOT NULL,
  annual_budget REAL NOT NULL
);

CREATE TABLE JobRoles (
  role_id INTEGER PRIMARY KEY AUTOINCREMENT,
  role_title TEXT NOT NULL UNIQUE,
  job_level TEXT NOT NULL,
  min_salary REAL NOT NULL,
  max_salary REAL NOT NULL
);

CREATE TABLE Employees (
  employee_id INTEGER PRIMARY KEY AUTOINCREMENT,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  department_id INTEGER NOT NULL,
  role_id INTEGER NOT NULL,
  manager_id INTEGER,
  hire_date TEXT NOT NULL,
  employment_status TEXT NOT NULL,
  performance_rating REAL,
  FOREIGN KEY (department_id) REFERENCES Departments(department_id),
  FOREIGN KEY (role_id) REFERENCES JobRoles(role_id),
  FOREIGN KEY (manager_id) REFERENCES Employees(employee_id)
);

CREATE TABLE Salaries (
  salary_id INTEGER PRIMARY KEY AUTOINCREMENT,
  employee_id INTEGER NOT NULL,
  effective_date TEXT NOT NULL,
  base_salary REAL NOT NULL,
  bonus REAL NOT NULL DEFAULT 0,
  currency TEXT NOT NULL DEFAULT 'USD',
  FOREIGN KEY (employee_id) REFERENCES Employees(employee_id)
);

CREATE TABLE Attendance (
  attendance_id INTEGER PRIMARY KEY AUTOINCREMENT,
  employee_id INTEGER NOT NULL,
  work_date TEXT NOT NULL,
  status TEXT NOT NULL,
  hours_worked REAL NOT NULL DEFAULT 0,
  FOREIGN KEY (employee_id) REFERENCES Employees(employee_id)
);
`);

  const depts: Array<[string, string, number]> = [
    ['Data & Analytics', 'London', 1450000],
    ['Engineering', 'London', 2900000],
    ['Product Management', 'New York', 1120000],
    ['Revenue & Sales', 'New York', 1850000],
    ['Marketing', 'Berlin', 960000],
    ['People & Operations', 'Toronto', 780000],
  ];
  depts.forEach(([n, l, b]) =>
    statements.push(`INSERT INTO Departments (department_name, location, annual_budget) VALUES (${esc(n)}, ${esc(l)}, ${b});`)
  );

  const roles: Array<[string, string, number, number]> = [
    ['Junior Data Analyst', 'IC1', 52000, 68000],
    ['Data Analyst', 'IC2', 68000, 92000],
    ['Senior BI Analyst', 'IC3', 92000, 125000],
    ['Analytics Manager', 'M1', 118000, 155000],
    ['Software Engineer', 'IC2', 85000, 120000],
    ['Senior Software Engineer', 'IC3', 120000, 165000],
    ['Product Manager', 'IC3', 105000, 145000],
    ['Account Executive', 'IC2', 72000, 110000],
    ['Growth Specialist', 'IC2', 65000, 90000],
    ['VP of Analytics', 'Exec', 165000, 220000],
  ];
  roles.forEach(([t, lvl, min, max]) =>
    statements.push(
      `INSERT INTO JobRoles (role_title, job_level, min_salary, max_salary) VALUES (${esc(t)}, ${esc(lvl)}, ${min}, ${max});`
    )
  );

  const empSeeds: Array<[string, number, number, number | null, string, string, number | null]> = [
    ['Eleanor Vance', 1, 10, null, '2020-03-15', 'Active', 4.8],
    ['David Sterling', 2, 6, 1, '2020-06-01', 'Active', 4.6],
    ['Rachel Lin', 1, 4, 1, '2021-02-10', 'Active', 4.7],
    ['Samuel Okafor', 3, 7, 1, '2021-05-18', 'Active', 4.4],
    ['Claire Dubois', 4, 8, 1, '2021-08-22', 'Active', 4.3],
    ['Lucas Meyer', 5, 9, 1, '2022-01-12', 'Active', 4.2],
    ['Maya Krishnan', 1, 3, 3, '2022-03-07', 'Active', 4.9],
    ['Thomas Wright', 1, 2, 3, '2022-07-19', 'Active', 4.1],
    ['Sofia Rossi', 1, 2, 3, '2023-01-09', 'Active', 4.5],
    ['Omar Farooq', 1, 1, 3, '2024-02-14', 'Active', 4.0],
    ['Hannah Kim', 1, 3, 3, '2022-11-01', 'Active', 4.6],
    ['Noah Gallagher', 1, 1, 3, '2025-01-20', 'Active', null],
    ['Benjamin Hayes', 2, 6, 2, '2021-04-12', 'Active', 4.7],
    ['Aisha Mensah', 2, 5, 2, '2022-08-03', 'Active', 4.4],
    ['Liam Novak', 2, 5, 2, '2023-03-27', 'Active', 4.2],
    ['Chloe Martin', 2, 5, 2, '2023-09-11', 'Active', 3.9],
    ['Ethan Cho', 2, 6, 2, '2021-10-05', 'On Leave', 4.5],
    ['Grace Morales', 2, 5, 2, '2024-06-17', 'Active', 4.1],
    ['Victor Alvarez', 3, 7, 4, '2022-04-25', 'Active', 4.3],
    ['Nadia Petrov', 3, 7, 4, '2023-02-13', 'Active', 4.6],
    ['Owen Mercer', 3, 3, 4, '2023-11-06', 'Active', 4.0],
    ['Zara Ahmed', 4, 8, 5, '2022-05-30', 'Active', 4.8],
    ['Caleb Foster', 4, 8, 5, '2023-04-17', 'Active', 3.7],
    ['Isabella Cruz', 4, 8, 5, '2024-01-08', 'Active', 4.4],
    ['Julian Grant', 4, 8, 5, '2022-09-19', 'Resigned', 3.5],
    ['Freya Lind', 5, 9, 6, '2022-10-10', 'Active', 4.5],
    ['Rohan Kapoor', 5, 9, 6, '2023-07-03', 'Active', 4.2],
    ['Sienna Cole', 5, 2, 6, '2024-03-18', 'Active', 4.3],
    ['Mateo Silva', 6, 4, 1, '2021-09-01', 'Active', 4.5],
    ['Ruby Jenkins', 6, 2, 29, '2023-05-22', 'Active', 4.1],
    ['Adrian Park', 6, 1, 29, '2024-08-12', 'Active', 3.9],
    ['Leila Mansour', 1, 2, 3, '2023-06-14', 'Active', 4.4],
    ['Daniel Reed', 2, 5, 2, '2024-04-01', 'Active', 4.2],
    ['Kavita Rao', 1, 3, 3, '2021-12-06', 'Active', 4.8],
    ['Tariq Zain', 4, 8, 5, '2023-10-23', 'Active', 4.1],
    ['Nora Bauer', 5, 9, 6, '2024-09-02', 'Active', null],
  ];

  empSeeds.forEach(([name, deptId, roleId, mgrId, hireDate, status, rating], idx) => {
    const email = `${name.toLowerCase().replace(/\s+/g, '.')}@company.internal`;
    statements.push(
      `INSERT INTO Employees (full_name, email, department_id, role_id, manager_id, hire_date, employment_status, performance_rating) VALUES (${esc(
        name
      )}, ${esc(email)}, ${deptId}, ${roleId}, ${mgrId === null ? 'NULL' : mgrId}, ${esc(hireDate)}, ${esc(
        status
      )}, ${rating === null ? 'NULL' : rating});`
    );

    const role = roles[roleId - 1];
    const startSalary = Math.round(role[2] + (role[3] - role[2]) * (0.25 + rand() * 0.35));
    const startBonus = Math.round(startSalary * (0.05 + rand() * 0.08));
    statements.push(
      `INSERT INTO Salaries (employee_id, effective_date, base_salary, bonus, currency) VALUES (${idx + 1}, ${esc(
        hireDate
      )}, ${startSalary}, ${startBonus}, 'USD');`
    );

    // Add a raise record in 2025 or 2026 for employees hired before 2025
    if (hireDate < '2025-01-01') {
      const raiseSalary = Math.round(startSalary * (1.06 + rand() * 0.1));
      const raiseBonus = Math.round(raiseSalary * (0.08 + rand() * 0.08));
      const raiseDate = hireDate < '2023-01-01' ? '2025-04-01' : '2026-04-01';
      statements.push(
        `INSERT INTO Salaries (employee_id, effective_date, base_salary, bonus, currency) VALUES (${idx + 1}, ${esc(
          raiseDate
        )}, ${raiseSalary}, ${raiseBonus}, 'USD');`
      );
    }
  });

  // Attendance logs for 10 recent workdays across first 20 employees
  const workDates = [
    '2026-11-02', '2026-11-03', '2026-11-04', '2026-11-05', '2026-11-06',
    '2026-11-09', '2026-11-10', '2026-11-11', '2026-11-12', '2026-11-13',
  ];
  for (let empId = 1; empId <= 20; empId++) {
    for (const wd of workDates) {
      const r = rand();
      const status = r < 0.72 ? 'Present' : r < 0.9 ? 'Remote' : r < 0.96 ? 'Paid Leave' : 'Sick Leave';
      const hours = status === 'Present' || status === 'Remote' ? Number((7.5 + rand() * 1.5).toFixed(1)) : 0;
      statements.push(
        `INSERT INTO Attendance (employee_id, work_date, status, hours_worked) VALUES (${empId}, ${esc(
          wd
        )}, ${esc(status)}, ${hours});`
      );
    }
  }

  statements.push(`
CREATE INDEX idx_employees_dept ON Employees(department_id);
CREATE INDEX idx_employees_mgr ON Employees(manager_id);
CREATE INDEX idx_salaries_emp ON Salaries(employee_id, effective_date);
CREATE INDEX idx_attendance_emp ON Attendance(employee_id);

CREATE VIEW vw_EmployeeDirectory AS
SELECT
  e.employee_id,
  e.full_name,
  d.department_name,
  j.role_title,
  j.job_level,
  m.full_name AS manager_name,
  e.hire_date,
  e.employment_status,
  e.performance_rating
FROM Employees e
JOIN Departments d ON e.department_id = d.department_id
JOIN JobRoles j ON e.role_id = j.role_id
LEFT JOIN Employees m ON e.manager_id = m.employee_id;
`);

  return statements.join('\n');
}

export function buildMarketingDbSql(): string {
  const rand = mulberry32(317841);
  const statements: string[] = [];

  statements.push(`
CREATE TABLE Channels (
  channel_id INTEGER PRIMARY KEY AUTOINCREMENT,
  channel_name TEXT NOT NULL UNIQUE,
  channel_type TEXT NOT NULL
);

CREATE TABLE Campaigns (
  campaign_id INTEGER PRIMARY KEY AUTOINCREMENT,
  campaign_name TEXT NOT NULL,
  channel_id INTEGER NOT NULL,
  start_date TEXT NOT NULL,
  end_date TEXT NOT NULL,
  target_audience TEXT NOT NULL,
  status TEXT NOT NULL,
  planned_budget REAL NOT NULL,
  FOREIGN KEY (channel_id) REFERENCES Channels(channel_id)
);

CREATE TABLE Customers (
  customer_id INTEGER PRIMARY KEY AUTOINCREMENT,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  acquisition_channel_id INTEGER NOT NULL,
  acquisition_date TEXT NOT NULL,
  country TEXT NOT NULL,
  ltv_tier TEXT NOT NULL,
  FOREIGN KEY (acquisition_channel_id) REFERENCES Channels(channel_id)
);

CREATE TABLE AdSpend (
  spend_id INTEGER PRIMARY KEY AUTOINCREMENT,
  campaign_id INTEGER NOT NULL,
  spend_date TEXT NOT NULL,
  impressions INTEGER NOT NULL,
  clicks INTEGER NOT NULL,
  spend_amount REAL NOT NULL,
  FOREIGN KEY (campaign_id) REFERENCES Campaigns(campaign_id)
);

CREATE TABLE Conversions (
  conversion_id INTEGER PRIMARY KEY AUTOINCREMENT,
  campaign_id INTEGER NOT NULL,
  customer_id INTEGER NOT NULL,
  conversion_date TEXT NOT NULL,
  conversion_type TEXT NOT NULL,
  revenue_generated REAL NOT NULL,
  FOREIGN KEY (campaign_id) REFERENCES Campaigns(campaign_id),
  FOREIGN KEY (customer_id) REFERENCES Customers(customer_id)
);
`);

  const channels = [
    ['Google Paid Search', 'Paid'],
    ['LinkedIn B2B Ads', 'Paid'],
    ['Newsletter Email', 'Owned'],
    ['Organic SQL Blog', 'Organic'],
    ['Partner Referral', 'Referral'],
  ];
  channels.forEach(([n, t]) =>
    statements.push(`INSERT INTO Channels (channel_name, channel_type) VALUES (${esc(n)}, ${esc(t)});`)
  );

  const campaigns: Array<[string, number, string, string, string, string, number]> = [
    ['Q1 Enterprise BI Search', 1, '2026-01-05', '2026-03-31', 'Enterprise Buyers', 'Completed', 18000],
    ['LinkedIn Data Leader Summit', 2, '2026-02-01', '2026-04-15', 'VP & Directors', 'Completed', 24000],
    ['Spring Product Launch Digest', 3, '2026-03-10', '2026-05-10', 'Active Subscribers', 'Completed', 4500],
    ['SQL Optimization Guide SEO', 4, '2026-01-01', '2026-12-31', 'Analysts & Devs', 'Active', 6000],
    ['Agency Partner Co-Sell', 5, '2026-03-01', '2026-09-30', 'Mid-Market SMB', 'Completed', 12000],
    ['Q2 High-Intent SQL Keywords', 1, '2026-04-01', '2026-06-30', 'IT & BI Leads', 'Completed', 21000],
    ['LinkedIn Analytics Case Study', 2, '2026-05-15', '2026-08-15', 'Data Managers', 'Completed', 19500],
    ['Q3 Renewal & Upsell Drip', 3, '2026-07-01', '2026-09-30', 'Existing Accounts', 'Completed', 3800],
    ['Q4 Cyber Week Search Push', 1, '2026-10-15', '2026-12-05', 'All Commercial', 'Active', 26000],
    ['Year-End Executive Webinar', 2, '2026-10-01', '2026-12-10', 'C-Suite & VPs', 'Active', 15000],
  ];
  campaigns.forEach(([name, chId, start, end, aud, status, budget]) =>
    statements.push(
      `INSERT INTO Campaigns (campaign_name, channel_id, start_date, end_date, target_audience, status, planned_budget) VALUES (${esc(
        name
      )}, ${chId}, ${esc(start)}, ${esc(end)}, ${esc(aud)}, ${esc(status)}, ${budget});`
    )
  );

  const countries = ['United States', 'United Kingdom', 'Germany', 'Canada', 'Australia'];
  const tiers = ['High', 'Medium', 'Low'];
  for (let i = 1; i <= 45; i++) {
    const chId = ((i - 1) % 5) + 1;
    const acqDate = addDays('2026-01-04', Math.floor(rand() * 310));
    const country = countries[i % countries.length];
    const tier = tiers[i % 3 === 0 ? 0 : i % 3 === 1 ? 1 : 2];
    statements.push(
      `INSERT INTO Customers (full_name, email, acquisition_channel_id, acquisition_date, country, ltv_tier) VALUES (${esc(
        `Lead Contact ${i}`
      )}, ${esc(`lead${i}@prospect.io`)}, ${chId}, ${esc(acqDate)}, ${esc(country)}, ${esc(tier)});`
    );
  }

  for (let campId = 1; campId <= campaigns.length; campId++) {
    const camp = campaigns[campId - 1];
    const weeklyRows = 8;
    const baseSpend = camp[6] / weeklyRows;
    for (let w = 0; w < weeklyRows; w++) {
      const sDate = addDays(camp[2], w * 7);
      const spend = Number((baseSpend * (0.75 + rand() * 0.45)).toFixed(2));
      const impressions = Math.round(spend * (28 + rand() * 22));
      const clicks = Math.round(impressions * (0.018 + rand() * 0.032));
      statements.push(
        `INSERT INTO AdSpend (campaign_id, spend_date, impressions, clicks, spend_amount) VALUES (${campId}, ${esc(
          sDate
        )}, ${impressions}, ${clicks}, ${spend});`
      );
    }
  }

  const convTypes = ['Demo Request', 'Trial Signup', 'Paid Subscription', 'Enterprise Contract'];
  for (let i = 1; i <= 95; i++) {
    const campId = ((i - 1) % campaigns.length) + 1;
    const custId = Math.floor(rand() * 45) + 1;
    const cDate = addDays(campaigns[campId - 1][2], Math.floor(rand() * 55));
    const cType = convTypes[Math.floor(rand() * convTypes.length)];
    const rev =
      cType === 'Enterprise Contract'
        ? Number((4200 + rand() * 5500).toFixed(2))
        : cType === 'Paid Subscription'
        ? Number((680 + rand() * 1400).toFixed(2))
        : cType === 'Trial Signup'
        ? Number((120 + rand() * 240).toFixed(2))
        : 0;
    statements.push(
      `INSERT INTO Conversions (campaign_id, customer_id, conversion_date, conversion_type, revenue_generated) VALUES (${campId}, ${custId}, ${esc(
        cDate
      )}, ${esc(cType)}, ${rev});`
    );
  }

  statements.push(`
CREATE INDEX idx_adspend_campaign ON AdSpend(campaign_id);
CREATE INDEX idx_conversions_campaign ON Conversions(campaign_id);
CREATE INDEX idx_customers_channel ON Customers(acquisition_channel_id);

CREATE VIEW vw_CampaignROI AS
SELECT
  c.campaign_id,
  c.campaign_name,
  ch.channel_name,
  c.status,
  ROUND(COALESCE((SELECT SUM(a.spend_amount) FROM AdSpend a WHERE a.campaign_id = c.campaign_id), 0), 2) AS total_spend,
  COALESCE((SELECT COUNT(*) FROM Conversions cv WHERE cv.campaign_id = c.campaign_id), 0) AS total_conversions,
  ROUND(COALESCE((SELECT SUM(cv.revenue_generated) FROM Conversions cv WHERE cv.campaign_id = c.campaign_id), 0), 2) AS total_revenue
FROM Campaigns c
JOIN Channels ch ON c.channel_id = ch.channel_id;
`);

  return statements.join('\n');
}

export function buildAutoSalesDbSql(): string {
  const rand = mulberry32(482911);
  const statements: string[] = [];

  statements.push(`
CREATE TABLE Dealerships (
  dealership_id INTEGER PRIMARY KEY AUTOINCREMENT,
  dealership_name TEXT NOT NULL,
  region TEXT NOT NULL,
  city TEXT NOT NULL
);

CREATE TABLE Vehicles (
  vehicle_id INTEGER PRIMARY KEY AUTOINCREMENT,
  make TEXT NOT NULL,
  model TEXT NOT NULL,
  vehicle_type TEXT NOT NULL,
  fuel_type TEXT NOT NULL,
  model_year INTEGER NOT NULL,
  msrp REAL NOT NULL
);

CREATE TABLE Salespeople (
  salesperson_id INTEGER PRIMARY KEY AUTOINCREMENT,
  full_name TEXT NOT NULL,
  dealership_id INTEGER NOT NULL,
  hire_date TEXT NOT NULL,
  FOREIGN KEY (dealership_id) REFERENCES Dealerships(dealership_id)
);

CREATE TABLE VehicleSales (
  sale_id INTEGER PRIMARY KEY AUTOINCREMENT,
  vehicle_id INTEGER NOT NULL,
  dealership_id INTEGER NOT NULL,
  salesperson_id INTEGER NOT NULL,
  sale_date TEXT NOT NULL,
  sale_price REAL NOT NULL,
  financing_type TEXT NOT NULL,
  customer_satisfaction INTEGER,
  FOREIGN KEY (vehicle_id) REFERENCES Vehicles(vehicle_id),
  FOREIGN KEY (dealership_id) REFERENCES Dealerships(dealership_id),
  FOREIGN KEY (salesperson_id) REFERENCES Salespeople(salesperson_id)
);
`);

  const dealers = [
    ['Metro North Motors', 'North', 'Chicago'],
    ['Pacific Coast Auto', 'West', 'Seattle'],
    ['Sunbelt Fleet & Auto', 'South', 'Austin'],
    ['Atlantic Drive Group', 'East', 'Boston'],
  ];
  dealers.forEach(([n, r, c]) =>
    statements.push(`INSERT INTO Dealerships (dealership_name, region, city) VALUES (${esc(n)}, ${esc(r)}, ${esc(c)});`)
  );

  const vehicles: Array<[string, string, string, string, number, number]> = [
    ['Toyota', 'RAV4 Hybrid', 'SUV', 'Hybrid', 2026, 36500],
    ['Toyota', 'Camry', 'Sedan', 'Hybrid', 2026, 31200],
    ['Ford', 'F-150 Lightning', 'Truck', 'Electric', 2026, 58900],
    ['Ford', 'Explorer', 'SUV', 'Gasoline', 2025, 42400],
    ['Honda', 'CR-V', 'SUV', 'Hybrid', 2026, 35800],
    ['Honda', 'Civic', 'Sedan', 'Gasoline', 2026, 26900],
    ['Tesla', 'Model Y', 'SUV', 'Electric', 2026, 46900],
    ['Hyundai', 'Ioniq 5', 'SUV', 'Electric', 2026, 44500],
    ['BMW', 'X3', 'SUV', 'Gasoline', 2025, 51200],
    ['Kia', 'EV6', 'SUV', 'Electric', 2026, 43900],
  ];
  vehicles.forEach(([mk, md, vt, ft, yr, msrp]) =>
    statements.push(
      `INSERT INTO Vehicles (make, model, vehicle_type, fuel_type, model_year, msrp) VALUES (${esc(mk)}, ${esc(
        md
      )}, ${esc(vt)}, ${esc(ft)}, ${yr}, ${msrp});`
    )
  );

  const reps: Array<[string, number, string]> = [
    ['Jordan Blake', 1, '2022-04-01'],
    ['Samantha Cho', 1, '2023-08-15'],
    ['Devon Ortiz', 2, '2021-11-01'],
    ['Laura Kim', 2, '2024-02-10'],
    ['Marcus Bell', 3, '2022-06-20'],
    ['Priya Nair', 3, '2023-09-12'],
    ['Daniel Fox', 4, '2021-05-03'],
    ['Claire Vance', 4, '2024-01-15'],
  ];
  reps.forEach(([n, d, hd]) =>
    statements.push(`INSERT INTO Salespeople (full_name, dealership_id, hire_date) VALUES (${esc(n)}, ${d}, ${esc(hd)});`)
  );

  const fin = ['Loan', 'Lease', 'Cash'];
  for (let i = 1; i <= 84; i++) {
    const vIdx = Math.floor(rand() * vehicles.length);
    const repIdx = Math.floor(rand() * reps.length);
    const dId = reps[repIdx][1] as number;
    const sDate = addDays('2026-01-05', Math.floor(rand() * 320));
    const msrp = vehicles[vIdx][5];
    const salePrice = Math.round(msrp * (0.94 + rand() * 0.08));
    const financing = fin[Math.floor(rand() * fin.length)];
    const csat = rand() < 0.08 ? 'NULL' : String(Math.floor(rand() * 2) + 4);
    statements.push(
      `INSERT INTO VehicleSales (vehicle_id, dealership_id, salesperson_id, sale_date, sale_price, financing_type, customer_satisfaction) VALUES (${
        vIdx + 1
      }, ${dId}, ${repIdx + 1}, ${esc(sDate)}, ${salePrice}, ${esc(financing)}, ${csat});`
    );
  }

  statements.push(`
CREATE INDEX idx_autosales_date ON VehicleSales(sale_date);
CREATE INDEX idx_autosales_vehicle ON VehicleSales(vehicle_id);
`);

  return statements.join('\n');
}
