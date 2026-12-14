export interface CurriculumLesson {
  id: string;
  title: string;
  summary: string;
  concepts: string[];
  database: 'SalesDB' | 'HRDB' | 'MarketingDB';
  explanation: string;
  businessExample: string;
  sampleSql: string;
  expectedOutcome: string;
  checkQuestion: {
    prompt: string;
    options: string[];
    correctIndex: number;
    explanation: string;
  };
}

export interface CurriculumModule {
  id: string;
  number: number;
  title: string;
  phase: string;
  description: string;
  lessons: CurriculumLesson[];
}

export const SQL_CURRICULUM: CurriculumModule[] = [
  {
    id: 'mod-1',
    number: 1,
    title: 'SQL Basics',
    phase: 'Phase 1 · Foundations',
    description: 'Master querying, filtering, sorting, pattern matching, and NULL awareness.',
    lessons: [
      {
        id: 'm1-l1',
        title: 'SELECT, FROM, DISTINCT & LIMIT',
        summary: 'Retrieve specific columns, remove duplicates, and preview large tables safely.',
        concepts: ['SELECT', 'FROM', 'DISTINCT', 'LIMIT'],
        database: 'SalesDB',
        explanation:
          'As a Data Analyst, you rarely want SELECT * on production tables. Selecting explicit columns clarifies intent, DISTINCT reveals unique values (like countries or segments), and LIMIT keeps exploratory previews fast.',
        businessExample: 'List the unique countries where SalesDB customers are located, then preview the 5 newest signups.',
        sampleSql: `SELECT DISTINCT country\nFROM Customers\nORDER BY country ASC;\n\nSELECT customer_id, full_name, country, segment, signup_date\nFROM Customers\nORDER BY signup_date DESC\nLIMIT 5;`,
        expectedOutcome: 'First result lists unique countries alphabetically; second lists the 5 most recently signed-up customers.',
        checkQuestion: {
          prompt: 'Which clause removes duplicate combinations of selected columns in a query result?',
          options: ['UNIQUE', 'DISTINCT', 'GROUP BY ALL', 'LIMIT'],
          correctIndex: 1,
          explanation: 'SELECT DISTINCT deduplicates identical rows in the final projection.',
        },
      },
      {
        id: 'm1-l2',
        title: 'WHERE, AND/OR, IN, BETWEEN, LIKE & NULL',
        summary: 'Filter rows accurately using logical operators, ranges, patterns, and IS NULL.',
        concepts: ['WHERE', 'AND / OR', 'IN', 'BETWEEN', 'LIKE', 'IS NULL'],
        database: 'HRDB',
        explanation:
          'Always wrap OR conditions in parentheses when mixing with AND. Remember that in SQL, NULL means unknown—comparing with `= NULL` never matches; you must use `IS NULL` or `IS NOT NULL`.',
        businessExample: 'Find active employees hired in 2023 or 2024 whose performance rating is missing (NULL) or above 4.5.',
        sampleSql: `SELECT employee_id, full_name, hire_date, employment_status, performance_rating\nFROM Employees\nWHERE employment_status = 'Active'\n  AND hire_date BETWEEN '2023-01-01' AND '2024-12-31'\n  AND (performance_rating IS NULL OR performance_rating >= 4.5)\nORDER BY hire_date DESC;`,
        expectedOutcome: 'Returns active 2023–2024 hires meeting either the NULL or >= 4.5 rating condition.',
        checkQuestion: {
          prompt: 'Why does `WHERE performance_rating = NULL` return zero rows in SQLite?',
          options: [
            'SQLite does not support NULL values in REAL columns',
            'NULL represents an unknown value, so `= NULL` evaluates to UNKNOWN rather than TRUE',
            'You must cast NULL to TEXT first',
            'NULL values are automatically filtered out before WHERE runs',
          ],
          correctIndex: 1,
          explanation: 'Three-valued SQL logic requires `IS NULL` or `IS NOT NULL` when testing for missing values.',
        },
      },
    ],
  },
  {
    id: 'mod-2',
    number: 2,
    title: 'SQL Aggregations',
    phase: 'Phase 1 · Foundations',
    description: 'Summarize business metrics using aggregate functions, GROUP BY, HAVING, and CASE WHEN.',
    lessons: [
      {
        id: 'm2-l1',
        title: 'COUNT, SUM, AVG, MIN, MAX & GROUP BY',
        summary: 'Roll up transactional rows into KPI summaries by category, channel, or segment.',
        concepts: ['COUNT', 'SUM', 'AVG', 'MIN', 'MAX', 'GROUP BY'],
        database: 'SalesDB',
        explanation:
          'Every non-aggregated column in SELECT must appear in GROUP BY. Note the critical difference: COUNT(*) counts all rows including NULLs, whereas COUNT(column) skips NULLs.',
        businessExample: 'Calculate total orders, average shipping cost, and max discount percentage by sales channel.',
        sampleSql: `SELECT\n  sales_channel,\n  COUNT(*) AS total_orders,\n  ROUND(AVG(shipping_cost), 2) AS avg_shipping,\n  MAX(discount_pct) AS max_discount_pct\nFROM Orders\nGROUP BY sales_channel\nORDER BY total_orders DESC;`,
        expectedOutcome: 'One summary row per sales_channel ranked by order volume.',
        checkQuestion: {
          prompt: 'What is the difference between COUNT(*) and COUNT(performance_rating)?',
          options: [
            'They always return the same number',
            'COUNT(*) counts all rows; COUNT(performance_rating) excludes rows where performance_rating is NULL',
            'COUNT(column) counts distinct values only',
            'COUNT(*) only works on tables with a primary key',
          ],
          correctIndex: 1,
          explanation: 'Aggregate functions over a specific column ignore NULL values, while COUNT(*) counts every row.',
        },
      },
      {
        id: 'm2-l2',
        title: 'HAVING & Conditional Aggregation (CASE WHEN)',
        summary: 'Filter aggregated groups with HAVING and build pivot-style metrics using CASE WHEN.',
        concepts: ['HAVING', 'CASE WHEN'],
        database: 'SalesDB',
        explanation:
          'WHERE filters raw rows BEFORE grouping; HAVING filters groups AFTER aggregation. Combining SUM(CASE WHEN ... THEN 1 ELSE 0 END) lets analysts compute completion rates in a single scan.',
        businessExample: 'Find sales channels with at least 20 orders and measure completed vs cancelled order counts.',
        sampleSql: `SELECT\n  sales_channel,\n  COUNT(*) AS total_orders,\n  SUM(CASE WHEN status = 'Completed' THEN 1 ELSE 0 END) AS completed_orders,\n  SUM(CASE WHEN status = 'Cancelled' THEN 1 ELSE 0 END) AS cancelled_orders,\n  ROUND(100.0 * SUM(CASE WHEN status = 'Completed' THEN 1 ELSE 0 END) / COUNT(*), 1) AS completion_rate_pct\nFROM Orders\nGROUP BY sales_channel\nHAVING COUNT(*) >= 20\nORDER BY completion_rate_pct DESC;`,
        expectedOutcome: 'Shows order volume and completion rate per high-volume channel.',
        checkQuestion: {
          prompt: 'When should you put a condition in HAVING instead of WHERE?',
          options: [
            'Whenever filtering on a text column',
            'When the condition uses an aggregate result like SUM(amount) > 1000',
            'When sorting the output with ORDER BY',
            'HAVING is always faster than WHERE',
          ],
          correctIndex: 1,
          explanation: 'WHERE runs before GROUP BY and cannot reference aggregates; HAVING filters the grouped rows.',
        },
      },
    ],
  },
  {
    id: 'mod-3',
    number: 3,
    title: 'SQL JOINs',
    phase: 'Phase 2 · Relational Modeling',
    description: 'Combine normalized tables safely without accidental row fan-out.',
    lessons: [
      {
        id: 'm3-l1',
        title: 'INNER JOIN & LEFT JOIN',
        summary: 'Connect parent and child tables while preserving unmatched records when needed.',
        concepts: ['INNER JOIN', 'LEFT JOIN'],
        database: 'SalesDB',
        explanation:
          'INNER JOIN keeps only matching rows across both tables. LEFT JOIN keeps every row from the left table and fills unmatched right columns with NULL—essential for finding products never ordered or customers with zero purchases.',
        businessExample: 'Identify products and their total units sold, including products with 0 units sold.',
        sampleSql: `SELECT\n  p.product_id,\n  p.product_name,\n  c.category_name,\n  COALESCE(SUM(od.quantity), 0) AS total_units_sold\nFROM Products p\nINNER JOIN Categories c ON p.category_id = c.category_id\nLEFT JOIN OrderDetails od ON p.product_id = od.product_id\nGROUP BY p.product_id, p.product_name, c.category_name\nORDER BY total_units_sold ASC, p.product_name ASC;`,
        expectedOutcome: 'Lists all 24 products with 0 shown cleanly for unsold items via COALESCE.',
        checkQuestion: {
          prompt: 'If you put `WHERE od.quantity > 0` on a LEFT JOIN to OrderDetails, what happens?',
          options: [
            'Nothing changes',
            'Rows with NULL od.quantity fail the WHERE check, silently turning the LEFT JOIN into an INNER JOIN',
            'SQLite throws a syntax error',
            'COALESCE stops working',
          ],
          correctIndex: 1,
          explanation: 'Filtering right-table columns in WHERE eliminates unmatched NULL rows; put right-table filters in the ON clause if preserving left rows.',
        },
      },
      {
        id: 'm3-l2',
        title: 'Self JOINs, Multiple JOINs & Join Concepts (RIGHT / FULL OUTER)',
        summary: 'Query org hierarchies with Self JOINs and understand SQLite outer join patterns.',
        concepts: ['Self JOIN', 'Multiple JOINs', 'RIGHT JOIN', 'FULL OUTER JOIN'],
        database: 'HRDB',
        explanation:
          'A Self JOIN links a table to itself using distinct aliases (e.g., `e` for employee, `m` for manager). Modern SQLite 3.39+ supports RIGHT JOIN and FULL OUTER JOIN, though Data Analysts frequently prefer LEFT JOIN chains for readability.',
        businessExample: 'Display every employee alongside their department, job role, and direct manager name.',
        sampleSql: `SELECT\n  e.full_name AS employee,\n  d.department_name,\n  j.role_title,\n  COALESCE(m.full_name, 'Executive / Top Level') AS manager_name\nFROM Employees e\nJOIN Departments d ON e.department_id = d.department_id\nJOIN JobRoles j ON e.role_id = j.role_id\nLEFT JOIN Employees m ON e.manager_id = m.employee_id\nORDER BY d.department_name, e.full_name;`,
        expectedOutcome: 'Shows every employee including the VP whose manager_id is NULL.',
        checkQuestion: {
          prompt: 'Why did we use LEFT JOIN instead of INNER JOIN when joining Employees `e` to manager `m`?',
          options: [
            'Because INNER JOIN cannot join a table to itself',
            'To keep top-level executives whose manager_id is NULL',
            'To double the row count',
            'Because SQLite requires LEFT JOIN on foreign keys',
          ],
          correctIndex: 1,
          explanation: 'INNER JOIN would drop the VP whose manager_id is NULL.',
        },
      },
    ],
  },
  {
    id: 'mod-4',
    number: 4,
    title: 'Subqueries and CTEs',
    phase: 'Phase 2 · Relational Modeling',
    description: 'Break complex business logic into readable Common Table Expressions and existence checks.',
    lessons: [
      {
        id: 'm4-l1',
        title: 'Subqueries, EXISTS & NOT EXISTS',
        summary: 'Filter datasets using nested queries and safe anti-joins.',
        concepts: ['Subqueries', 'Correlated subqueries', 'EXISTS', 'NOT EXISTS'],
        database: 'MarketingDB',
        explanation:
          'NOT EXISTS is safer than NOT IN when the subquery column might contain NULLs—because a single NULL inside NOT IN causes the entire predicate to return empty results.',
        businessExample: 'Find campaigns that generated AdSpend but have zero recorded conversions.',
        sampleSql: `SELECT\n  c.campaign_id,\n  c.campaign_name,\n  c.status\nFROM Campaigns c\nWHERE EXISTS (\n  SELECT 1 FROM AdSpend a WHERE a.campaign_id = c.campaign_id\n)\nAND NOT EXISTS (\n  SELECT 1 FROM Conversions cv WHERE cv.campaign_id = c.campaign_id\n);`,
        expectedOutcome: 'Safely identifies campaigns with spend and zero conversions (empty if every campaign converted).',
        checkQuestion: {
          prompt: 'Why do senior analysts prefer `NOT EXISTS` over `NOT IN (subquery)`?',
          options: [
            'NOT IN is illegal in SQLite',
            'If the subquery returns any NULL, NOT IN evaluates to empty results',
            'NOT EXISTS sorts the result automatically',
            'NOT IN cannot reference another table',
          ],
          correctIndex: 1,
          explanation: '`x NOT IN (1, 2, NULL)` becomes `x != 1 AND x != 2 AND x != NULL`, which is UNKNOWN for every row.',
        },
      },
      {
        id: 'm4-l2',
        title: 'CTEs, Multiple CTEs & UNION / UNION ALL',
        summary: 'Structure multi-step pipelines cleanly using WITH clauses and set operations.',
        concepts: ['CTE', 'Multiple CTEs', 'UNION', 'UNION ALL'],
        database: 'MarketingDB',
        explanation:
          'CTEs let you aggregate tables at different grains (like AdSpend per campaign and Conversions per campaign) BEFORE joining them—preventing fan-out duplicate multiplication! Use UNION ALL when combining non-overlapping sets for better performance.',
        businessExample: 'Compute true Campaign ROAS by aggregating spend and conversions in separate CTEs before joining.',
        sampleSql: `WITH SpendByCampaign AS (\n  SELECT campaign_id, ROUND(SUM(spend_amount), 2) AS total_spend\n  FROM AdSpend\n  GROUP BY campaign_id\n),\nConvByCampaign AS (\n  SELECT campaign_id, COUNT(*) AS conversions, ROUND(SUM(revenue_generated), 2) AS total_revenue\n  FROM Conversions\n  GROUP BY campaign_id\n)\nSELECT\n  c.campaign_name,\n  s.total_spend,\n  COALESCE(cv.conversions, 0) AS conversions,\n  COALESCE(cv.total_revenue, 0) AS total_revenue,\n  ROUND(COALESCE(cv.total_revenue, 0) / NULLIF(s.total_spend, 0), 2) AS roas\nFROM Campaigns c\nJOIN SpendByCampaign s ON c.campaign_id = s.campaign_id\nLEFT JOIN ConvByCampaign cv ON c.campaign_id = cv.campaign_id\nORDER BY roas DESC;`,
        expectedOutcome: 'Accurately computes ROAS per campaign with zero join inflation.',
        checkQuestion: {
          prompt: 'Why should you aggregate AdSpend and Conversions in separate CTEs before joining them?',
          options: [
            'SQLite forbids joining two fact tables directly',
            'Joining many-to-many rows before aggregating multiplies spend and revenue counts (fan-out bug)',
            'CTEs automatically create permanent tables',
            'Because NULLIF only works inside CTEs',
          ],
          correctIndex: 1,
          explanation: 'Pre-aggregating to the campaign_id grain prevents multiplying N spend rows by M conversion rows.',
        },
      },
    ],
  },
  {
    id: 'mod-5',
    number: 5,
    title: 'Window Functions',
    phase: 'Phase 3 · Analytical SQL',
    description: 'Rank, compare period-over-period changes, and compute running totals without collapsing rows.',
    lessons: [
      {
        id: 'm5-l1',
        title: 'ROW_NUMBER, RANK, DENSE_RANK & PARTITION BY',
        summary: 'Compute top-N per group rankings cleanly.',
        concepts: ['ROW_NUMBER', 'RANK', 'DENSE_RANK', 'PARTITION BY'],
        database: 'HRDB',
        explanation:
          'Unlike GROUP BY, window functions preserve individual rows while calculating across a window frame. ROW_NUMBER assigns unique sequential integers; RANK leaves gaps on ties; DENSE_RANK assigns consecutive ranks.',
        businessExample: 'Rank the latest base salary of active employees within each department.',
        sampleSql: `WITH LatestSalary AS (\n  SELECT\n    employee_id,\n    base_salary,\n    ROW_NUMBER() OVER (PARTITION BY employee_id ORDER BY effective_date DESC) AS rn\n  FROM Salaries\n)\nSELECT\n  d.department_name,\n  e.full_name,\n  ls.base_salary,\n  DENSE_RANK() OVER (PARTITION BY d.department_name ORDER BY ls.base_salary DESC) AS dept_salary_rank\nFROM Employees e\nJOIN Departments d ON e.department_id = d.department_id\nJOIN LatestSalary ls ON e.employee_id = ls.employee_id AND ls.rn = 1\nWHERE e.employment_status = 'Active'\nORDER BY d.department_name, dept_salary_rank;`,
        expectedOutcome: 'Ranks active employees from highest to lowest current salary inside each department.',
        checkQuestion: {
          prompt: 'If two employees tie for 1st highest salary, what rank does the 3rd employee receive under DENSE_RANK()?',
          options: ['1', '2', '3', '4'],
          correctIndex: 1,
          explanation: 'DENSE_RANK does not skip numbers after ties (1, 1, 2), whereas RANK produces (1, 1, 3).',
        },
      },
      {
        id: 'm5-l2',
        title: 'LAG, LEAD, Running Totals & Moving Averages',
        summary: 'Measure month-over-month growth and cumulative revenue.',
        concepts: ['LAG', 'LEAD', 'Running totals', 'Moving averages'],
        database: 'SalesDB',
        explanation:
          'LAG(col, 1) accesses the previous row in the ordered window; LEAD looks ahead. Using `ROWS BETWEEN 2 PRECEDING AND CURRENT ROW` builds a 3-period rolling moving average.',
        businessExample: 'Calculate monthly paid revenue, previous month revenue, running total, and 3-month moving average.',
        sampleSql: `WITH MonthlyRev AS (\n  SELECT\n    strftime('%Y-%m', p.payment_date) AS year_month,\n    ROUND(SUM(p.amount), 2) AS revenue\n  FROM Payments p\n  WHERE p.payment_status = 'Paid'\n  GROUP BY strftime('%Y-%m', p.payment_date)\n)\nSELECT\n  year_month,\n  revenue,\n  LAG(revenue) OVER (ORDER BY year_month) AS prev_month_revenue,\n  ROUND(SUM(revenue) OVER (ORDER BY year_month ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW), 2) AS running_total,\n  ROUND(AVG(revenue) OVER (ORDER BY year_month ROWS BETWEEN 2 PRECEDING AND CURRENT ROW), 2) AS moving_avg_3m\nFROM MonthlyRev\nORDER BY year_month;`,
        expectedOutcome: 'Produces a complete executive monthly revenue trend table.',
        checkQuestion: {
          prompt: 'What does `ROWS BETWEEN 2 PRECEDING AND CURRENT ROW` include?',
          options: [
            'Only the row 2 positions earlier',
            'Up to 3 rows: the 2 previous rows plus the current row',
            'All rows in the table',
            'The next 2 rows ahead',
          ],
          correctIndex: 1,
          explanation: 'It defines a 3-row rolling window ending at the current row.',
        },
      },
    ],
  },
  {
    id: 'mod-6',
    number: 6,
    title: 'Analytical SQL',
    phase: 'Phase 3 · Analytical SQL',
    description: 'Translate business questions into cohort retention, segmentation, and growth KPIs.',
    lessons: [
      {
        id: 'm6-l1',
        title: 'Customer Segmentation & Retention',
        summary: 'Classify repeat buyers vs one-time shoppers and compute RFM-style tiers.',
        concepts: ['Customer segmentation', 'Customer retention', 'Cohort analysis'],
        database: 'SalesDB',
        explanation:
          'Customer retention starts by finding each customer’s first order date (acquisition cohort) and counting how many distinct orders or months they returned.',
        businessExample: 'Segment customers by order frequency and total net paid spend.',
        sampleSql: `WITH CustomerMetrics AS (\n  SELECT\n    c.customer_id,\n    c.full_name,\n    c.segment,\n    COUNT(DISTINCT o.order_id) AS order_count,\n    ROUND(COALESCE(SUM(CASE WHEN p.payment_status = 'Paid' THEN p.amount ELSE 0 END), 0), 2) AS lifetime_spend\n  FROM Customers c\n  LEFT JOIN Orders o ON c.customer_id = o.customer_id\n  LEFT JOIN Payments p ON o.order_id = p.order_id\n  GROUP BY c.customer_id\n)\nSELECT\n  CASE\n    WHEN order_count >= 4 THEN 'Loyal (4+ Orders)'\n    WHEN order_count BETWEEN 2 AND 3 THEN 'Repeat (2-3 Orders)'\n    WHEN order_count = 1 THEN 'One-Time Buyer'\n    ELSE 'No Orders'\n  END AS retention_tier,\n  COUNT(*) AS customer_count,\n  ROUND(AVG(lifetime_spend), 2) AS avg_ltv\nFROM CustomerMetrics\nGROUP BY retention_tier\nORDER BY avg_ltv DESC;`,
        expectedOutcome: 'Groups customers into retention tiers with average LTV per tier.',
        checkQuestion: {
          prompt: 'Why is `COUNT(DISTINCT o.order_id)` safer than `COUNT(o.order_id)` when joining Orders to Payments?',
          options: [
            'If an order ever had multiple payment rows, COUNT(o.order_id) would double-count the order',
            'COUNT(o.order_id) ignores NULLs while DISTINCT does not',
            'SQLite requires DISTINCT inside LEFT JOIN',
            'They behave identically in all schemas',
          ],
          correctIndex: 0,
          explanation: 'Using COUNT(DISTINCT primary_key) guards against 1-to-many join duplication.',
        },
      },
      {
        id: 'm6-l2',
        title: 'Product Margin & Marketing Channel Efficiency',
        summary: 'Measure profitability beyond top-line revenue and track CAC/CPC.',
        concepts: ['Revenue analysis', 'Product performance', 'Marketing performance'],
        database: 'MarketingDB',
        explanation:
          'High-volume channels are not always the most profitable. Combining CTR (clicks/impressions), CPC (spend/clicks), and ROAS (revenue/spend) tells the complete growth story.',
        businessExample: 'Evaluate marketing channel CTR, CPC, and return on ad spend.',
        sampleSql: `WITH ChannelSpend AS (\n  SELECT c.channel_id, SUM(a.impressions) AS impr, SUM(a.clicks) AS clicks, SUM(a.spend_amount) AS spend\n  FROM Campaigns c\n  JOIN AdSpend a ON c.campaign_id = a.campaign_id\n  GROUP BY c.channel_id\n),\nChannelRev AS (\n  SELECT c.channel_id, COUNT(cv.conversion_id) AS convs, SUM(cv.revenue_generated) AS rev\n  FROM Campaigns c\n  JOIN Conversions cv ON c.campaign_id = cv.campaign_id\n  GROUP BY c.channel_id\n)\nSELECT\n  ch.channel_name,\n  ROUND(100.0 * cs.clicks / NULLIF(cs.impr, 0), 2) AS ctr_pct,\n  ROUND(cs.spend / NULLIF(cs.clicks, 0), 2) AS avg_cpc,\n  ROUND(cr.rev / NULLIF(cs.spend, 0), 2) AS roas\nFROM Channels ch\nJOIN ChannelSpend cs ON ch.channel_id = cs.channel_id\nLEFT JOIN ChannelRev cr ON ch.channel_id = cr.channel_id\nORDER BY roas DESC;`,
        expectedOutcome: 'Compares CTR, CPC, and ROAS across all 5 channels.',
        checkQuestion: {
          prompt: 'Why wrap denominators in `NULLIF(spend, 0)`?',
          options: [
            'To convert integers to text',
            'To avoid division-by-zero errors or silent failures by returning NULL when spend is 0',
            'To round numbers to 2 decimal places',
            'To filter out zero rows automatically',
          ],
          correctIndex: 1,
          explanation: 'NULLIF(x, 0) turns 0 into NULL so division safely yields NULL instead of crashing or misleading.',
        },
      },
    ],
  },
  {
    id: 'mod-7',
    number: 7,
    title: 'Advanced SQL',
    phase: 'Phase 4 · Engineering & Optimization',
    description: 'Understand views, indexes, EXPLAIN QUERY PLAN, transactions, and referential integrity.',
    lessons: [
      {
        id: 'm7-l1',
        title: 'Views, Indexes & Query Optimization Fundamentals',
        summary: 'Inspect query execution plans and understand when indexes accelerate lookups.',
        concepts: ['Views', 'Indexes', 'Query optimisation'],
        database: 'SalesDB',
        explanation:
          'Views encapsulate reusable business definitions (`vw_OrderSummary`). Indexes avoid full table scans (`SCAN`) in favor of `SEARCH ... USING INDEX`. Note that wrapping an indexed column in a function like `strftime("%Y", order_date)` can prevent index usage—prefer range predicates (`order_date >= "2026-01-01"`).',
        businessExample: 'Inspect SQLite’s query plan for an indexed lookup vs a full scan.',
        sampleSql: `EXPLAIN QUERY PLAN\nSELECT order_id, order_date, status\nFROM Orders\nWHERE order_date >= '2026-06-01' AND order_date < '2026-07-01';`,
        expectedOutcome: 'Shows SEARCH Orders USING INDEX idx_orders_date.',
        checkQuestion: {
          prompt: 'Why is `WHERE order_date >= "2026-01-01"` better for index use than `WHERE strftime("%Y", order_date) = "2026"`?',
          options: [
            'strftime() cannot be used in WHERE',
            'Applying a function to the indexed column prevents SQLite from using the B-tree index directly',
            'Range comparisons always return fewer columns',
            'Date strings cannot be compared with >=',
          ],
          correctIndex: 1,
          explanation: 'SARGable predicates compare the raw indexed column against constants.',
        },
      },
      {
        id: 'm7-l2',
        title: 'Transactions & Data Integrity',
        summary: 'Protect multi-step writes with BEGIN / COMMIT / ROLLBACK and foreign keys.',
        concepts: ['Transactions', 'Data integrity', 'Database relationships'],
        database: 'SalesDB',
        explanation:
          'Transactions guarantee all-or-nothing updates. Foreign keys prevent orphaned child rows when PRAGMA foreign_keys = ON is active.',
        businessExample: 'Inspect foreign keys on Orders and verify transaction syntax.',
        sampleSql: `PRAGMA foreign_key_list('Orders');\nPRAGMA index_list('Orders');`,
        expectedOutcome: 'Displays the foreign key link from Orders.customer_id to Customers.customer_id and active indexes.',
        checkQuestion: {
          prompt: 'What does ROLLBACK do inside a transaction?',
          options: [
            'Saves all pending inserts permanently',
            'Undoes all uncommitted changes since BEGIN TRANSACTION',
            'Deletes the database file',
            'Rebuilds all indexes',
          ],
          correctIndex: 1,
          explanation: 'ROLLBACK safely reverts the database to its state before the transaction started.',
        },
      },
    ],
  },
  {
    id: 'mod-8',
    number: 8,
    title: 'Real-World Projects and Interviews',
    phase: 'Phase 4 · Career Readiness',
    description: 'Tackle executive case studies and high-frequency Data Analyst SQL interview prompts.',
    lessons: [
      {
        id: 'm8-l1',
        title: 'Interview Pattern: Top N Per Group & Gap Analysis',
        summary: 'Solve classic FAANG/BI interview prompts cleanly with CTEs and window functions.',
        concepts: ['Interview simulations', 'Complex queries', 'Business case studies'],
        database: 'SalesDB',
        explanation:
          'Top-N per group, month-over-month retention, and consecutive activity streaks are among the top 5 SQL interview patterns. Always state your grain clearly before writing SELECT.',
        businessExample: 'Find the top 2 highest-revenue products inside each product category.',
        sampleSql: `WITH ProductRev AS (\n  SELECT\n    c.category_name,\n    p.product_name,\n    ROUND(SUM(od.quantity * od.unit_price), 2) AS revenue\n  FROM Products p\n  JOIN Categories c ON p.category_id = c.category_id\n  JOIN OrderDetails od ON p.product_id = od.product_id\n  JOIN Orders o ON od.order_id = o.order_id\n  WHERE o.status IN ('Completed', 'Shipped')\n  GROUP BY c.category_name, p.product_name\n),\nRanked AS (\n  SELECT\n    *,\n    DENSE_RANK() OVER (PARTITION BY category_name ORDER BY revenue DESC) AS rnk\n  FROM ProductRev\n)\nSELECT category_name, product_name, revenue, rnk\nFROM Ranked\nWHERE rnk <= 2\nORDER BY category_name, rnk;`,
        expectedOutcome: 'Returns the top 2 revenue-generating products for each of the 6 categories.',
        checkQuestion: {
          prompt: 'Why must filtering on `rnk <= 2` happen in an outer query or CTE instead of `WHERE DENSE_RANK() OVER (...) <= 2`?',
          options: [
            'Window functions are evaluated after WHERE and GROUP BY, so they cannot appear in WHERE',
            'DENSE_RANK only returns strings',
            'SQLite only allows one WHERE clause per database',
            'Because ORDER BY runs first',
          ],
          correctIndex: 0,
          explanation: 'SQL logical evaluation order evaluates SELECT window functions after WHERE/GROUP BY/HAVING.',
        },
      },
    ],
  },
];
