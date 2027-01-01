import { lazy, Suspense, type ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from './AppShell';
import { ErrorBoundary } from './ErrorBoundary';
import { LoadingScreen, OnboardingGuard } from './OnboardingGuard';
import { Today } from '../features/today/Today';
import { Planner } from '../features/planner/Planner';

const Onboarding = lazy(() => import('../features/onboarding/Onboarding').then((m) => ({ default: m.Onboarding })));
const Plan = lazy(() => import('../features/plan/Plan').then((m) => ({ default: m.Plan })));
const RhythmLayout = lazy(() => import('../features/rhythm/RhythmLayout').then((m) => ({ default: m.RhythmLayout })));
const Clock = lazy(() => import('../features/rhythm/Clock').then((m) => ({ default: m.Clock })));
const Consistency = lazy(() => import('../features/rhythm/Consistency').then((m) => ({ default: m.Consistency })));
const Patterns = lazy(() => import('../features/rhythm/Patterns').then((m) => ({ default: m.Patterns })));
const ReportsArchive = lazy(() => import('../features/rhythm/Reports').then((m) => ({ default: m.ReportsArchive })));
const ReportDetail = lazy(() => import('../features/rhythm/Reports').then((m) => ({ default: m.ReportDetail })));
const You = lazy(() => import('../features/you/You').then((m) => ({ default: m.You })));
const Evidence = lazy(() => import('../features/you/Evidence').then((m) => ({ default: m.Evidence })));
const Privacy = lazy(() => import('../features/you/Privacy').then((m) => ({ default: m.Privacy })));
const NotFound = lazy(() => import('../features/NotFound').then((m) => ({ default: m.NotFound })));

function Lazy({ children }: { children: ReactNode }) {
  return <Suspense fallback={<LoadingScreen />}>{children}</Suspense>;
}

function guarded() {
  return (
    <OnboardingGuard>
      <AppShell />
    </OnboardingGuard>
  );
}

export function AppRouter() {
  const rawBase = import.meta.env.BASE_URL || '/';
  const basename = rawBase === '/' ? undefined : rawBase.replace(/\/$/, '');
  return (
    <BrowserRouter basename={basename}>
      <ErrorBoundary>
        <Routes>
          <Route
            path="/welcome"
            element={
              <Lazy>
                <Onboarding />
              </Lazy>
            }
          />
          <Route element={guarded()}>
            <Route index element={<Navigate to="/today" replace />} />
            <Route path="/today" element={<Today />} />
            <Route
              path="/plan"
              element={
                <Lazy>
                  <Plan />
                </Lazy>
              }
            />
            <Route path="/planner" element={<Planner />} />
            <Route
              path="/rhythm"
              element={
                <Lazy>
                  <RhythmLayout />
                </Lazy>
              }
            >
              <Route
                index
                element={
                  <Lazy>
                    <Clock />
                  </Lazy>
                }
              />
              <Route
                path="progress"
                element={
                  <Lazy>
                    <Consistency />
                  </Lazy>
                }
              />
              <Route
                path="consistency"
                element={
                  <Lazy>
                    <Consistency />
                  </Lazy>
                }
              />
              <Route
                path="patterns"
                element={
                  <Lazy>
                    <Patterns />
                  </Lazy>
                }
              />
              <Route
                path="reports"
                element={
                  <Lazy>
                    <ReportsArchive />
                  </Lazy>
                }
              />
              <Route
                path="reports/:weekStart"
                element={
                  <Lazy>
                    <ReportDetail />
                  </Lazy>
                }
              />
            </Route>
            <Route
              path="/you"
              element={
                <Lazy>
                  <You />
                </Lazy>
              }
            />
            <Route
              path="/you/evidence"
              element={
                <Lazy>
                  <Evidence />
                </Lazy>
              }
            />
            <Route
              path="/you/privacy"
              element={
                <Lazy>
                  <Privacy />
                </Lazy>
              }
            />
          </Route>
          <Route
            path="*"
            element={
              <Lazy>
                <NotFound />
              </Lazy>
            }
          />
        </Routes>
      </ErrorBoundary>
    </BrowserRouter>
  );
}
