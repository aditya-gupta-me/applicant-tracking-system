import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { createBrowserRouter, RouterProvider } from 'react-router-dom'
import Login from './pages/Auth/Login.tsx'
import SignUp from './pages/Auth/SignUp.tsx'
import Dashboard from './pages/Dashboard.tsx'
import { ProtectedLayout } from './components/layout/ProtectedLayout.tsx'
import { GuestLayout } from './components/layout/GuestLayout.tsx'
import OnboardingOrganization from './pages/Onboarding/OnboardingOrganization.tsx'
import CreateOrganization from './pages/Onboarding/CreateOrganization.tsx'
import JoinOrganization from './pages/Onboarding/JoinOrganization.tsx'
import { NoOrganizationRequiredLayout } from './components/layout/NoOrganizationRequiredLayout.tsx'
import InviteMember from './pages/Admin/InviteUser.tsx'
import { AdminLayout } from './components/layout/AdminLayout.tsx'
import Organization from './pages/Organization.tsx'
import UpdateOrganization from './pages/Admin/UpdateOrganization.tsx'
import UserAccount from './pages/User/UserAccount.tsx'
import CreateDepartment from './pages/Admin/CreateDepartment.tsx'
import ManageSkills from './pages/Job Posting/ManageSkills.tsx'
import JobPosting from './pages/Job Posting/JobPosting.tsx'
import CreateJobPosting from './pages/Job Posting/CreateJobPosting.tsx'
import JobPostingDetail from './pages/Job Posting/JobPostingDetail.tsx'
import { OrganizationStatusBootstrap } from './components/OrganizationStatusBootstrap.tsx'
import { AdminStatusBootstrap } from './components/AdminStatusBootstrap.tsx'
import Application from './pages/Applications/Applications.tsx'
import JobApplications from './pages/Applications/JobApplications.tsx'
import CandidateProfile from './pages/Applications/CandidateProfile.tsx'


const router = createBrowserRouter([
  // Public Routes
  {
    path: '/',
    element: <App/>
  },

  // Guest only routes
  {
    element: <GuestLayout/>,
    children: [
      {
        path: '/login',
        element: <Login/>
      },
      {
        path: '/signup',
        element: <SignUp/>
      }
    ]
  },

  // Protected Routes Group
  {
    element: <ProtectedLayout/>,
    children: [
      {
        path: '/dashboard',
        element: <Dashboard/>
      },
      {
        element: <NoOrganizationRequiredLayout/>,
        children: [
          {
            path: '/onboarding/organization',
            element: <OnboardingOrganization/>
          },
          {
            path: '/onboarding/organization/create',
            element: <CreateOrganization/>
          },
        ]
      },
      // Admin Layout
      {
        element: <AdminLayout/>,
        children: [
          {
            path: '/invite-members',
            element: <InviteMember/>
          },
          {
            path: '/organization/update',
            element: <UpdateOrganization/>
          },
          {
            path: '/organization/department/create',
            element: <CreateDepartment/>
          }
        ]
      },
      {
        path: '/invite/:inviteToken',
        element: <JoinOrganization/>
      },
      {
        path: '/organization',
        element: <Organization/>
      },
      {
        path: '/account',
        element: <UserAccount/>
      },
      {
        path: '/job-posting',
        element: <JobPosting/>
      },
      {
        path: '/job-posting/:jobId',
        element: <JobPostingDetail/>
      },
      {
        path: '/job-posting/:jobId/applications',
        element: <JobApplications/>
      },
      {
        path: '/job-posting/:jobId/applications/:candidateId',
        element: <CandidateProfile/>
      },
      {
        path: '/job-posting/create',
        element: <CreateJobPosting/>
      },
      {
        path: '/skills/manage',
        element: <ManageSkills/>
      },
      {
        path: '/applications',
        element: <Application/>
      }
    ]
  }
])

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <>
      <OrganizationStatusBootstrap />
      <AdminStatusBootstrap/>
      <RouterProvider router={router}/>
    </>
  </StrictMode>,
)