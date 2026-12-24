/** Skills recognised without AI. `Name=alias|alias` when the name alone is not a safe match. */
const RAW = `JavaScript=javascript|ecmascript|es6
TypeScript
Python
Java=java(?!script)
C++=c\\+\\+|cpp
C#=c#|c sharp
Go=golang|go lang|go(?=[,/;]| \\(| programming)
Rust=rust(?!y)
Ruby
PHP
Kotlin
Swift=swift(?!ly)
Scala
R=r programming|rstudio
SQL
HTML=html5?
CSS=css3?
Sass=sass|scss
Bash=bash|shell script\\w*
React=react(?:\\.?js)?(?! native)
React Native
Next.js=next\\.?js
Vue=vue(?:\\.?js)?
Angular=angular(?:js)?
Svelte
Redux
Tailwind CSS=tailwind(?: ?css)?
Bootstrap
Node.js=node(?:\\.?js)?
Express=express(?:\\.?js)?(?= *[,;/|)]|\\s*$|\\.| and| server| api| backend)|express\\.?js
NestJS=nest\\.?js
Django
Flask
FastAPI
Spring Boot=spring ?boot|spring framework
Ruby on Rails=rails
Laravel
ASP.NET=asp\\.net|\\.net
GraphQL
REST APIs=rest(?:ful)?[ -]?apis?|rest(?:ful)? (?:web )?services|restful
gRPC
WebSockets=websockets?|socket\\.io
Microservices=micro-?services?
MongoDB=mongo ?db|mongoose
PostgreSQL=postgres(?:ql)?
MySQL
SQLite
Redis
Elasticsearch=elastic ?search|opensearch
DynamoDB
Cassandra
Firebase=firebase|firestore
Supabase
Kafka=kafka
RabbitMQ
AWS=aws|amazon web services
Azure
Google Cloud=google cloud|gcp
Docker
Kubernetes=kubernetes|k8s
Terraform
Ansible
Jenkins
GitHub Actions
CI/CD=ci ?/ ?cd|continuous integration
Linux=linux|unix
Nginx
Git=git(?!hub|lab)
Agile=agile|scrum
Jira
Unit testing=unit test\\w*|jest|vitest|junit|pytest|mocha
End-to-end testing=cypress|playwright|selenium|e2e
Authentication=authentication|oauth|jwt|sso
System design=system design|distributed systems?
Data structures=data structures?|algorithms?
Object-oriented design=object[- ]oriented|oop|design patterns?
Machine learning=machine learning|\\bml\\b
Deep learning=deep learning|neural networks?
NLP=nlp|natural language processing
Computer vision=computer vision|opencv
LLMs=llms?|large language models?|generative ai|langchain
TensorFlow
PyTorch
scikit-learn=scikit[- ]learn|sklearn
Pandas
NumPy
Spark=(?:apache |py)spark
Hadoop
Airflow
dbt
Snowflake
BigQuery
Tableau
Power BI=power ?bi
Excel=(?:microsoft |ms )?excel(?!l| at| in)
Statistics=statistics|statistical
A/B testing=a/b test\\w*|experimentation
Data analysis=data analy\\w+
ETL=etl|data pipelines?
Figma
UX design=ux|user experience
UI design=ui design|user interface design
User research
Accessibility=accessibility|wcag|a11y
Product management
Product strategy
Roadmapping=road ?map\\w*
Project management
Stakeholder management=stakeholders?
Leadership=leadership|team lead
Mentoring=mentor\\w*
Communication=communication skills|written communication|verbal communication
Presentation=presentations?
Negotiation
Customer service=customer service|customer support
Sales
Salesforce
Marketing
SEO
Content strategy=content strategy|content marketing
Google Analytics
Financial modeling=financial model\\w*
Accounting
Budgeting=budget\\w*
Recruiting=recruit(?:ing|ment)|talent acquisition
Observability=observability|prometheus|grafana|datadog
Performance optimization=performance (?:optimi[sz]ation|tuning)|caching
Security=application security|owasp|cyber ?security
Android
iOS`;

const SKILLS = RAW.split('\n').map((line) => {
  const eq = line.indexOf('=');
  const name = eq < 0 ? line : line.slice(0, eq);
  const pattern = eq < 0 ? name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') : line.slice(eq + 1);
  return { name, re: new RegExp(`(?<![a-z0-9+#.])(?:${pattern})(?![a-z0-9+#])`, 'im') };
});

export const detectSkills = (text: string): string[] => SKILLS.filter((s) => s.re.test(text)).map((s) => s.name);
