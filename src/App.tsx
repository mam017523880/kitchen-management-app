import React from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { LoginPage } from './components/LoginPage';
import { AppShell } from './components/AppShell';
import { DashboardView } from './components/DashboardView';
import { SuperAdminView } from './components/SuperAdminView';
import { ChecklistsView } from './components/ChecklistsView';
import { VerificationView } from './components/VerificationView';
import { TemperatureView } from './components/TemperatureView';
import { ChatView, NoticesView } from './components/ChatNoticesView';
import { AlarmsView } from './components/AlarmsView';
import { EmployeesView } from './components/EmployeesView';
import { AuditView, ReportsView, SettingsView } from './components/AuditReportsSettingsView';

class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error.message };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-dvh flex items-center justify-center p-6 bg-[#0B1220] text-white">
          <div className="max-w-md p-6 rounded-xl bg-[#0F172A] border border-red-900 space-y-3">
            <h1 className="text-lg font-semibold">Application Error</h1>
            <p className="text-xs text-slate-300 font-mono-num break-all">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold cursor-pointer"
            >
              Reload
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const WorkspaceRouter: React.FC = () => {
  const { ready, session, activeView } = useApp();

  if (!ready) {
    return (
      <div className="min-h-dvh flex items-center justify-center bg-[#0B1220] text-slate-300 text-sm">
        Kitchen Management
      </div>
    );
  }

  if (!session) {
    return <LoginPage />;
  }

  const renderView = () => {
    switch (activeView) {
      case 'super_admin':
        return <SuperAdminView />;
      case 'checklists':
        return <ChecklistsView />;
      case 'verification':
        return <VerificationView />;
      case 'temperature':
        return <TemperatureView />;
      case 'chat':
        return <ChatView />;
      case 'notices':
        return <NoticesView />;
      case 'alarms':
        return <AlarmsView />;
      case 'employees':
        return <EmployeesView />;
      case 'audit':
        return <AuditView />;
      case 'reports':
        return <ReportsView />;
      case 'settings':
        return <SettingsView />;
      case 'dashboard':
      default:
        return session.role === 'super_admin' && !session.activeViewCompanyId ? (
          <SuperAdminView />
        ) : (
          <DashboardView />
        );
    }
  };

  return <AppShell>{renderView()}</AppShell>;
};

export default function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <WorkspaceRouter />
      </AppProvider>
    </ErrorBoundary>
  );
}
