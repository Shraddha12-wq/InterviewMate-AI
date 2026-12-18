-- InterviewMate AI - Sample Curated Question Bank Seed
-- Note: Default admin & demo student accounts can also be seeded via `flask seed-db`
-- or Python `app.utils.seed.seed_initial_data()` so password hashes use Werkzeug PBKDF2/scrypt.

USE interviewmate_ai;

INSERT INTO question_bank (
  title, question_text, category, topic, target_role, difficulty,
  hints_json, sample_answer, key_concepts_json, source, is_public
) VALUES
(
  'React Reconciliation & Virtual DOM',
  'Explain how React reconciliation works and why keys matter when rendering dynamic lists.',
  'Technical',
  'React.js',
  'Frontend Developer',
  'Intermediate',
  JSON_ARRAY('Mention Fiber tree diffing', 'Explain why array indexes as keys cause state bugs during reordering'),
  'React maintains a lightweight representation of the UI in memory (Fiber nodes). When state changes, React compares the new tree with the previous one using heuristics (O(n)): elements of different types produce different trees, and developer-provided stable keys let React match list items across renders so state and DOM nodes are preserved rather than recreated.',
  JSON_ARRAY('Virtual DOM', 'Fiber', 'Reconciliation heuristics', 'Stable keys'),
  'curated',
  1
),
(
  'Database Indexing & Query Performance',
  'How do B-Tree indexes speed up SQL queries in MySQL, and when can an index actually hurt performance?',
  'Technical',
  'MySQL & Databases',
  'Backend Engineer',
  'Intermediate',
  JSON_ARRAY('Discuss O(log n) lookup vs full table scan', 'Think about INSERT/UPDATE/DELETE write amplification and low-cardinality columns'),
  'A B-Tree index keeps sorted keys in balanced tree pages so InnoDB can locate matching rows in O(log n) without scanning every row. However, each write (INSERT/UPDATE/DELETE) must update the index tree, adding latency and storage overhead. Indexes also hurt when applied to low-cardinality columns or when queries break leftmost-prefix ordering.',
  JSON_ARRAY('B-Tree', 'InnoDB', 'Leftmost prefix', 'Write amplification', 'Cardinality'),
  'curated',
  1
),
(
  'REST API Authentication with JWT',
  'Compare session-based authentication with JWT authentication. How do you mitigate JWT security risks?',
  'Technical',
  'Security & Auth',
  'Full-Stack Developer',
  'Intermediate',
  JSON_ARRAY('Compare stateful vs stateless verification', 'Mention short-lived access tokens, HttpOnly cookies, and token revocation'),
  'Session auth stores session state on the server and sends an opaque session ID cookie, making revocation trivial. JWTs are self-contained signed tokens verified statelessly, scaling well across services. To mitigate risks, use short expirations, strong signing secrets, HTTPS, avoid storing sensitive data in claims, and pair with refresh-token rotation or deny-lists.',
  JSON_ARRAY('Stateless auth', 'Token expiration', 'XSS/CSRF', 'Refresh rotation'),
  'curated',
  1
),
(
  'System Design: Rate Limiter',
  'Design a distributed rate limiter for an API gateway handling 50,000 requests per second.',
  'Technical',
  'System Design',
  'Senior Software Engineer',
  'Advanced',
  JSON_ARRAY('Discuss Token Bucket vs Sliding Window Log', 'Mention Redis atomic Lua scripts and race condition handling'),
  'Use a Token Bucket or Sliding Window Counter backed by Redis in-memory clusters. Execute check-and-decrement atomically via Redis Lua scripts to prevent race conditions under concurrency. Partition keys by user/IP, replicate across regions asynchronously if slight over-limit tolerance is acceptable, and return HTTP 429 with Retry-After headers.',
  JSON_ARRAY('Token Bucket', 'Redis Lua', 'Atomicity', 'HTTP 429', 'Horizontal scaling'),
  'curated',
  1
),
(
  'Conflict Resolution in Cross-Functional Teams',
  'Tell me about a time you strongly disagreed with a teammate or stakeholder on a technical or product decision. How did you handle it?',
  'HR',
  'Conflict Resolution',
  'Software Engineer',
  'Intermediate',
  JSON_ARRAY('Use the STAR framework (Situation, Task, Action, Result)', 'Show empathy, data-driven discussion, and measurable outcome'),
  'Situation: On an e-commerce checkout sprint, a PM wanted to launch without load-testing a new payment webhook. Task: Ensure reliability without missing the release window. Action: I ran a 2-hour benchmark showing a 12% timeout risk under peak traffic and proposed a phased rollout with feature flags. Result: We shipped on time for 10% traffic, caught a retry bug early, and achieved 99.98% checkout success.',
  JSON_ARRAY('STAR Method', 'Data-driven persuasion', 'Empathy', 'Ownership'),
  'curated',
  1
),
(
  'Handling Failure & Ownership',
  'Describe a mistake or production incident you caused or discovered. What did you learn and change afterward?',
  'HR',
  'Ownership & Accountability',
  'Software Engineer',
  'Beginner',
  JSON_ARRAY('Own the mistake directly without blaming others', 'Focus heavily on systemic prevention steps added afterward'),
  'Situation: Early in my role, I deployed a migration missing a default value that broke profile updates for 15 minutes. Task: Restore service and prevent recurrence. Action: I rolled back immediately, communicated status in our incident channel, and added automated migration dry-runs in CI. Result: Zero migration regressions over the next 12 months.',
  JSON_ARRAY('Accountability', 'Incident response', 'Blameless postmortem', 'Process improvement'),
  'curated',
  1
),
(
  'Prioritization Under Tight Deadlines',
  'How do you prioritize tasks when multiple urgent deliverables compete for your time?',
  'HR',
  'Time Management',
  'Product & Engineering',
  'Beginner',
  JSON_ARRAY('Highlight impact vs effort evaluation and proactive stakeholder communication'),
  'I start by clarifying true business impact and hard dependencies with stakeholders. I group tasks using an impact-versus-urgency matrix, tackle unblocking items first, negotiate scope on lower-value features early rather than silently missing deadlines, and communicate daily progress.',
  JSON_ARRAY('Prioritization', 'Stakeholder alignment', 'Scope management'),
  'curated',
  1
),
(
  'Python GIL & Async Concurrency',
  'What is Python''s Global Interpreter Lock (GIL), and how do you choose between threading, multiprocessing, and asyncio?',
  'Technical',
  'Python',
  'Backend Engineer',
  'Intermediate',
  JSON_ARRAY('Distinguish I/O-bound vs CPU-bound workloads', 'Explain CPython reference counting safety'),
  'In standard CPython, the GIL ensures only one thread executes Python bytecode at a time to protect memory management. For I/O-bound tasks (HTTP calls, DB queries), asyncio or threading works well because the GIL is released during I/O waits. For CPU-bound work (ML, image processing), use multiprocessing or C extensions so tasks run across multiple CPU cores.',
  JSON_ARRAY('CPython GIL', 'I/O-bound vs CPU-bound', 'asyncio', 'multiprocessing'),
  'curated',
  1
);
