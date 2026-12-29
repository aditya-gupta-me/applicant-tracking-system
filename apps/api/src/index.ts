import express, { Application, Request, Response } from "express";
import healthRouter from "./routes/health";
import { toNodeHandler } from "better-auth/node";
import { auth } from './lib/auth';
import cors from 'cors';
import organizationRouter from "./routes/organization";
import organizationAdmin from "./routes/organizationAdmin";
import userRouter from "./routes/user";
import departmentRouter from "./routes/department";
import skillsRouter from "./routes/skills";
import jobPostingRouter from "./routes/job-posting";
import publicJobRouter from "./routes/public-jobs";
import applicationsRouter from "./routes/applications";

const app: Application = express();
const PORT: number = process.env.PORT;


const allowedOrigins = [
    'http://localhost:3001',
    'http://localhost:5173'
];

// Allow all cross-origin requests
app.use(cors({
    origin: function (origin, callback) {
        if(!origin) {
            return callback(null, true);
        }

        if(allowedOrigins.indexOf(origin) !== -1) {
            callback(null, true);
        } else {
            callback(new Error('Not allowed by CORS'));
        }
    },
    methods: ["GET", "POST", "PUT", "DELETE"],
    credentials: true,
    allowedHeaders: ["Content-Type", "Authorization"]
}));

// middleware
app.use(express.json())

// better-auth
app.all('/api/auth/{*any}', toNodeHandler(auth));

// health router
app.use('/api/health', healthRouter);


// organization
app.use('/api/organization', organizationRouter);

// organization-Admin
app.use('/api/organization/admin', organizationAdmin);

// user-account router
app.use('/api/user', userRouter);

// department router
app.use('/api/department', departmentRouter);

// skills router
app.use('/api/skill', skillsRouter);

// job posting router
app.use('/api/job-posting', jobPostingRouter);

// public job router
app.use('/api/public/jobs', publicJobRouter);

// applications router
app.use('/api/applications', applicationsRouter);

// base endpoint
app.get('/', (req: Request, res: Response) => {
    console.log(req.method, req.url);

    return res.status(200).json({ 
        message: 'Hello world!' 
    })
})

app.listen(PORT, () => {
    console.log(`Server listening at ${PORT}`);
})