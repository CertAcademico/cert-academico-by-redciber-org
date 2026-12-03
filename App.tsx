
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { fetchLearningPaths } from './api';
import type { LearningPaths, LearningPath as LearningPathType, ContentBlock, Module } from './types';
import { getSession, logoutUser } from './authService';
import type { SessionUser } from './authService';
import {
  getCourseProgress,
  getUserProgress,
  getUserStats,
  markModuleComplete,
  saveModuleScore,
  resetCourseProgress,
  touchCourse,
} from './progressService';
import type { UserStats } from './progressService';
import type { UserProgressMap, ModuleScore, UserRole } from './types';
import QuizView from './components/QuizView';
import VideoPlayer from './components/VideoPlayer';
import InteractiveCard from './components/InteractiveCard';
import ProgressBar from './components/ProgressBar';
import FlashcardsView from './components/FlashcardsView';
import MemoryPuzzleView from './components/MemoryPuzzleView';
import H5PCheckView from './components/H5PCheckView';
import AICourseCompanion from './components/AICourseCompanion';
import LoginView from './components/LoginView';
import TeacherDashboard from './components/TeacherDashboard';
import ActivityView from './components/ActivityView';
import ModuleBadges from './components/ModuleBadges';
import { LIVE_SCHEDULE } from './liveSchedule';
import FinalSummary from './components/FinalSummary';
import SecretCard from './components/SecretCard';
import HearingPanel from './components/HearingPanel';
import ClassNotice from './components/ClassNotice';
import type { SubmissionContext } from './components/SubmissionBox';
import { MILESTONES, STAR_COURSES } from './milestones';
import { Stars } from './components/SubmissionBox';
import { getGroupProgress, getMilestoneStatus } from './submissionService';
import type { GroupProgress } from './submissionService';
import ScenarioLabView from './components/ScenarioLabView';
import ChallengeLabView from './components/ChallengeLabView';
import ExamView from './components/ExamView';
import LibraryView from './components/LibraryView';
import WallView from './components/WallView';
import { WALL_COURSES } from './wallService';
import HashLabView from './components/HashLabView';
import PromptLabView from './components/PromptLabView';
import QuickVoteView from './components/QuickVoteView';
import TeacherGuideView from './components/TeacherGuideView';
import DeliverableView from './components/DeliverableView';
import PublishBadgeModal from './components/PublishBadgeModal';
import AchievementWall from './components/AchievementWall';
import { getMyPublications } from './publicationService';
import type { MyPublication } from './publicationService';
import SlideDeckView from './components/SlideDeckView';
import ChangePasswordModal from './components/ChangePasswordModal';
import { FREE_ROUTE, PARTNER_LOGOS, isCampaignOpen, CAMPAIGN_OPEN_COURSES, QTC_ALLIANCE } from './platform';
import PqcAllianceCard from './components/PqcAllianceCard';
import { EXPERTISE_TRACKS, LEVEL_PATHS, TRACK_REQUIREMENTS } from './expertise';
import { getFollowDeclaration } from './followService';
import ExpertiseMapView from './components/ExpertiseMapView';
import CampaignRankCard from './components/CampaignRankCard';
import ScoreboardCard from './components/ScoreboardCard';
import { currentCampaignMessage, campaignDaysLeft } from './campaignMessages';
import ModuleFeedback from './components/ModuleFeedback';
import BlackFridayCard from './components/BlackFridayCard';
import { getMyCertificates, issueCertificate, ROUTE_CERTIFICATE_ID, ROUTE_CERTIFICATE_TITLE } from './certificateService';
import type { Certificate } from './certificateService';
import { CredentialModal, cleanCourseTitle, BADGE_TITLES, BadgeSvg } from './components/Credential';
import VerifyView from './components/VerifyView';
import { PrivacyPolicyContent } from './components/PrivacyPolicyView';
import { motion, AnimatePresence } from 'framer-motion';
import {
  PlayCircleIcon,
  CheckCircleIcon,
  iconMap,
  CalendarIcon,
  PointerIcon,
  DocumentTextIcon,
  QuestionMarkCircleIcon,
} from './components/icons';
import { formatRelativeTime } from './utils';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------
// Content renderer
// ---------------------------------------------------------------------------


// Bloques que el estudiante debe completar (o aprobar) antes de avanzar al siguiente módulo.
const INTERACTIVE_TYPES: ContentBlock['type'][] = ['quiz', 'flashcards', 'memory', 'h5p_check', 'scenario', 'challenge', 'exam', 'quick_vote', 'deliverable'];

const renderContentBlock = (
  block: ContentBlock,
  onComplete: () => void,
  onH5PComplete: (score: number, maxScore: number) => void,
  submission?: SubmissionContext,
  onExamPassed?: (score: number, maxScore: number) => void,
) => {
  switch (block.type) {
    case 'text': {
      const IconComponent = block.icon ? iconMap[block.icon] : null;
      return (
        <div className="flex flex-col items-center justify-center text-center p-8 my-4 bg-slate-800/50 rounded-lg">
          {IconComponent && (
            <div className="w-24 h-24 mb-6 text-slate-100">
              {React.createElement(IconComponent)}
            </div>
          )}
          <p className="text-xl md:text-2xl max-w-3xl leading-relaxed">{block.text}</p>
        </div>
      );
    }
    case 'video':
      return <VideoPlayer videoId={block.videoId} title={block.title} />;
    case 'quiz':
      return <QuizView onComplete={onComplete} data={block.quizData} />;
    case 'interactive':
      return <InteractiveCard title={block.title} items={block.items} />;
    case 'flashcards':
      return <FlashcardsView title={block.title} cards={block.cards} onComplete={onComplete} />;
    case 'memory':
      return <MemoryPuzzleView title={block.title} pairs={block.pairs} onComplete={onComplete} />;
    case 'h5p_check':
      return <H5PCheckView data={block} onComplete={onH5PComplete} />;
    case 'activity':
      // Audiencia simulada: el docente ve además el panel con las entregas de cada sala.
      if (submission?.isStaff && submission.pathId === 'prueba_digital' && submission.moduleId === 'pd_b7') {
        return <><HearingPanel /><ActivityView data={block} submission={submission} /></>;
      }
      if (submission?.canSubmit && submission.pathId === 'prueba_digital' && submission.moduleId === 'pd_b7') {
        return <><SecretCard pathId={submission.pathId} /><ActivityView data={block} submission={submission} /></>;
      }
      return <ActivityView data={block} submission={submission} />;
    case 'scenario':
      return <ScenarioLabView data={block} onComplete={onComplete} />;
    case 'challenge':
      return <ChallengeLabView data={block} onComplete={onComplete} />;
    case 'exam':
      return <ExamView data={block} onPassed={onExamPassed ?? onH5PComplete} />;
    case 'hash_lab':
      return <HashLabView data={block} />;
    case 'prompt_lab':
      return <PromptLabView data={block} />;
    case 'slides':
      return <SlideDeckView data={block} />;
    case 'quick_vote':
      return <QuickVoteView data={block} onComplete={onH5PComplete} />;
    case 'deliverable':
      return submission ? <DeliverableView data={block} pathId={submission.pathId} moduleId={submission.moduleId} onComplete={onComplete} /> : null;
    case 'teacher_guide':
      // Solo docentes, tutores y admin: trae las respuestas de las dinámicas.
      return submission?.isStaff ? <TeacherGuideView data={block} /> : null;
    case 'resource':
      return (
        <div className="my-6 flex flex-col md:flex-row md:items-center justify-between gap-4 bg-violet-500/10 border border-violet-500/40 rounded-2xl p-5 text-left">
          <div>
            <p className="text-lg font-bold text-white">{block.title}</p>
            <p className="text-sm text-slate-300 mt-1">{block.description}</p>
          </div>
          <a
            href={block.href}
            target="_blank"
            rel="noopener noreferrer"
            className="shrink-0 bg-violet-600 hover:bg-violet-500 text-white font-bold rounded-xl px-5 py-2.5 text-sm text-center"
          >
            {block.cta} ↗
          </a>
        </div>
      );
    default:
      return null;
  }
};

// ---------------------------------------------------------------------------
// LearningPathView
// ---------------------------------------------------------------------------

interface LearningPathViewProps {
  path: LearningPathType;
  pathId: string;
  onExit: () => void;
  userId: string;
  unlockAll: boolean;
  /** Puede agregar y eliminar materiales de la biblioteca. */
  isAdmin: boolean;
  /** Docente, tutor o admin: ve los entregables de todos. */
  isStaff: boolean;
  /** Puede subir entregables (el registro gratuito no). */
  canSubmit: boolean;
  /** Pertenece a la cohorte del curso (ve el muro). La campaña abre el curso, no el muro. */
  inCohort?: boolean;
}

// Cursos de sesiones libres (CERTs y CSIRTs, CTI · UEAN, conferencia de antisuplantación): se puede entrar a cualquier sesión en cualquier orden.
const OPEN_ORDER_PATHS = ['cert_csirt', 'cti_basico', 'antisuplantacion_seguros', 'ia_farmacias'];

const LearningPathView: React.FC<LearningPathViewProps> = ({ path, pathId, onExit, userId, unlockAll, isAdmin, isStaff, canSubmit, inCohort = true }) => {
  const [currentModuleIndex, setCurrentModuleIndex] = useState(0);
  const [showLibrary, setShowLibrary] = useState(false);
  const [showWall, setShowWall] = useState(false);
  const hasWall = WALL_COURSES.includes(pathId) && inCohort;
  // Estrellas por sesión (cursos con entregas en grupo).
  const hasStars = STAR_COURSES.includes(pathId);
  const [groupProgress, setGroupProgress] = useState<GroupProgress | null>(null);
  const refreshStars = useCallback(() => {
    if (!hasStars) return;
    getGroupProgress(pathId).then(setGroupProgress).catch(() => undefined);
    // Badges ganados gracias al grupo: se emiten aunque el estudiante no abra esa sesión.
    if (!canSubmit) return;
    for (const [id, m] of Object.entries(MILESTONES)) {
      if (m.pathId !== pathId) continue;
      getMilestoneStatus(id)
        .then(st => (st?.eligible ? issueCertificate(id) : undefined))
        .catch(() => undefined);
    }
  }, [hasStars, pathId, canSubmit]);
  useEffect(() => { refreshStars(); }, [refreshStars]);
  const hasDeliverable = (m: Module) => m.content.some(c => c.type === 'activity' && !!c.deliverable);
  const [completedModules, setCompletedModules] = useState<number[]>([]);
  const [isProgressLoading, setIsProgressLoading] = useState(true);
  // Reloj para abrir los bloques de la clase en vivo a su hora.
  const [clock, setClock] = useState(() => Date.now());
  useEffect(() => {
    if (!LIVE_SCHEDULE[pathId]) return;
    const t = window.setInterval(() => setClock(Date.now()), 30000);
    return () => window.clearInterval(t);
  }, [pathId]);
  const moduleContentRef = useRef<HTMLDivElement>(null);

  // Load progress (and mark the course as touched) whenever the path changes
  useEffect(() => {
    let cancelled = false;
    setIsProgressLoading(true);
    setCurrentModuleIndex(0);
    (async () => {
      await touchCourse(userId, pathId).catch(console.error);
      const cp = await getCourseProgress(userId, pathId).catch(() => null);
      if (cancelled) return;
      setCompletedModules(cp?.completedModules ?? []);
      setIsProgressLoading(false);
    })();
    return () => { cancelled = true; };
  }, [path, userId, pathId]);

  useEffect(() => {
    moduleContentRef.current?.focus();
  }, [currentModuleIndex]);

  // Auto-complete non-interactive modules
  useEffect(() => {
    const mod = path.modules[currentModuleIndex];
    if (!mod) return;
    const hasInteractive = mod.content.some(
      c => INTERACTIVE_TYPES.includes(c.type),
    );
    if (!hasInteractive) {
      setCompletedModules(prev => {
        if (prev.includes(currentModuleIndex)) return prev;
        markModuleComplete(userId, pathId, currentModuleIndex, path.modules.length).catch(console.error);
        return [...new Set([...prev, currentModuleIndex])];
      });
    }
  }, [currentModuleIndex, path, userId, pathId]);

  const isModuleLocked = (index: number): boolean => {
    if (isAdmin) return false; // El admin abre cualquier sesión, sin orden ni quizzes previos.
    if (path.modules[index]?.locked && !unlockAll) return true;
    // Clase en vivo: cada bloque se abre a su hora, ni antes ni dependiendo del reto anterior.
    const opensAt = LIVE_SCHEDULE[pathId]?.[index];
    if (opensAt) return clock < Date.parse(opensAt);
    // Cursos en cierre: todas las sesiones abiertas, sin esperar el quiz de la anterior.
    if (OPEN_ORDER_PATHS.includes(pathId)) return false;
    const checkInteractive = (m: Module) =>
      m.content.some(
        c => INTERACTIVE_TYPES.includes(c.type),
      );
    const firstQuizIndex = path.modules.findIndex(checkInteractive);
    if (firstQuizIndex === -1) return false;
    let lastQuizBeforeTarget = -1;
    for (let i = 0; i < index; i++) {
      if (checkInteractive(path.modules[i])) lastQuizBeforeTarget = i;
    }
    return lastQuizBeforeTarget !== -1 && !completedModules.includes(lastQuizBeforeTarget);
  };

  const handleSelectModule = (index: number) => {
    if (isModuleLocked(index)) return;
    setCurrentModuleIndex(index);
  };

  // Si el bloque tiene evaluación final, solo esa evaluación lo da por terminado.
  const markCurrentComplete = () => {
    setCompletedModules(prev => {
      if (prev.includes(currentModuleIndex)) return prev;
      markModuleComplete(userId, pathId, currentModuleIndex, path.modules.length).catch(console.error);
      return [...new Set([...prev, currentModuleIndex])];
    });
  };
  const handleExamPassed = (score: number, maxScore: number) => {
    saveModuleScore(userId, pathId, path.modules[currentModuleIndex].id, score, maxScore).catch(console.error);
    markCurrentComplete();
  };

  const handleQuizComplete = () => {
    if (path.modules[currentModuleIndex]?.content.some(c => c.type === 'exam')) return;
    setCompletedModules(prev => {
      if (prev.includes(currentModuleIndex)) return prev;
      markModuleComplete(userId, pathId, currentModuleIndex, path.modules.length).catch(console.error);
      return [...new Set([...prev, currentModuleIndex])];
    });
  };

  const handleH5PComplete = (score: number, maxScore: number) => {
    const moduleId = path.modules[currentModuleIndex].id;
    saveModuleScore(userId, pathId, moduleId, score, maxScore).catch(console.error);
    handleQuizComplete();
  };

  const goToNextModule = () => {
    if (currentModuleIndex < path.modules.length - 1) {
      handleSelectModule(currentModuleIndex + 1);
    }
  };

  // Reiniciar Ruta — limpia estado local Y el registro almacenado
  const handleReset = () => {
    setCurrentModuleIndex(0);
    setCompletedModules([]);
    resetCourseProgress(userId, pathId).catch(console.error);
  };

  const getModuleIcon = (module: Module, index: number) => {
    if (completedModules.includes(index)) return <CheckCircleIcon />;
    switch (module.content[0]?.type) {
      case 'video': return <PlayCircleIcon />;
      case 'quiz':
      case 'h5p_check':
      case 'exam': return <QuestionMarkCircleIcon />;
      case 'interactive':
      case 'flashcards':
      case 'memory': return <PointerIcon />;
      default: return <DocumentTextIcon />;
    }
  };

  const currentModule = path.modules[currentModuleIndex];
  const isCurrentInteractive = currentModule.content.some(
    c => INTERACTIVE_TYPES.includes(c.type),
  );
  const isCurrentCompleted = completedModules.includes(currentModuleIndex);
  const canGoNext =
    currentModuleIndex < path.modules.length - 1 &&
    (!isCurrentInteractive || isCurrentCompleted || !!LIVE_SCHEDULE[pathId]) &&
    !isModuleLocked(currentModuleIndex + 1);
  const isLastModule = currentModuleIndex === path.modules.length - 1;

  if (isProgressLoading) return <LoadingSpinner message="Cargando tu progreso..." />;

  return (
    <main className="bg-gradient-to-br from-slate-900 to-gray-800 min-h-screen text-white font-sans flex flex-col p-4 overflow-hidden">
      <div className="w-full max-w-7xl mx-auto flex-grow flex flex-col">
        <div className="flex justify-between items-center mb-4">
          <button
            onClick={onExit}
            aria-label="Volver al panel de rutas"
            className="text-sm text-blue-400 hover:underline"
          >
            ← Volver al Panel
          </button>
          <div className="flex flex-col items-center gap-1.5">
            <h1 className="text-2xl md:text-3xl font-bold text-center">{path.title}</h1>
            {PARTNER_LOGOS[pathId] && (
              <span className="inline-flex items-center gap-2 bg-white rounded-lg px-2.5 py-1">
                <span className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider">{PARTNER_LOGOS[pathId].label}</span>
                <img src={PARTNER_LOGOS[pathId].src} alt={PARTNER_LOGOS[pathId].alt} className="h-5 w-auto" />
              </span>
            )}
          </div>
          <div className="w-36 md:w-auto flex justify-end gap-2">
            {hasWall && (
              <button
                onClick={() => setShowWall(true)}
                className="text-sm text-sky-200 border border-sky-500/40 hover:border-sky-300 bg-sky-500/10 rounded-lg px-3 py-1.5"
              >
                💬 Muro
              </button>
            )}
            <button
              onClick={() => setShowLibrary(true)}
              className="text-sm text-violet-200 border border-violet-500/40 hover:border-violet-300 bg-violet-500/10 rounded-lg px-3 py-1.5"
            >
              📚 Biblioteca
            </button>
          </div>
        </div>
        {showWall && (
          <WallView pathId={pathId} courseTitle={path.title} userId={userId} isAdmin={isAdmin} onClose={() => setShowWall(false)} />
        )}
        {showLibrary && (
          <LibraryView pathId={pathId} path={path} isAdmin={isAdmin} userId={userId} onClose={() => setShowLibrary(false)} />
        )}

        <ProgressBar
          completedCount={completedModules.length}
          totalCount={path.modules.length}
          themeColor={pathId}
        />

        {pathId === QTC_ALLIANCE.courseId && (
          <PqcAllianceCard userId={userId} courseDone={completedModules.length >= path.modules.length} />
        )}

        <div className="flex-grow flex gap-6 flex-col lg:flex-row">
          {/* Sidebar */}
          <aside
            className={`w-full ${pathId === 'artificial_intelligence' ? 'lg:w-1/5' : 'lg:w-1/4'} bg-slate-800/50 rounded-2xl p-6 overflow-y-auto`}
          >
            <h2 className="text-lg font-semibold mb-4 text-slate-300">Módulos</h2>
            <nav>
              <ul>
                {path.modules.map((module, index) => {
                  const isLocked = isModuleLocked(index);
                  const isCompleted = completedModules.includes(index);
                  const isCurrent = index === currentModuleIndex;
                  let statusCls = 'text-slate-400 hover:text-white';
                  if (isLocked) statusCls = 'text-slate-500 cursor-not-allowed';
                  else if (isCurrent) statusCls = 'text-blue-400 font-bold bg-blue-500/10';
                  else if (isCompleted) statusCls = 'text-green-400 hover:text-green-300';

                  return (
                    <li key={module.id} className="mb-2">
                      <button
                        onClick={() => handleSelectModule(index)}
                        disabled={isLocked}
                        className={`w-full text-left transition-colors duration-200 p-3 rounded-md flex items-center gap-3 ${statusCls}`}
                        aria-current={isCurrent ? 'true' : undefined}
                      >
                        <div className="w-6 h-6 flex-shrink-0">{getModuleIcon(module, index)}</div>
                        <span className="flex-grow text-xs font-semibold leading-snug">{module.title}</span>
                        {hasStars && hasDeliverable(module) && (
                          <Stars
                            size="text-xs"
                            earned={[isCompleted, !!groupProgress?.delivered.includes(module.id), !!groupProgress?.starred.includes(module.id)]}
                          />
                        )}
                        {module.locked && !unlockAll && <span className="text-xs shrink-0" title="Sesión aún no habilitada">🔒</span>}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </nav>
          </aside>

          {/* Main content */}
          <section className="w-full lg:flex-1 flex flex-col min-w-0">
            <AnimatePresence mode="wait">
              <motion.div
                key={currentModuleIndex}
                initial={{ opacity: 0, x: 50 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -50 }}
                transition={{ duration: 0.5 }}
                className="bg-black/30 rounded-2xl shadow-2xl flex-grow p-8 overflow-y-auto outline-none focus:ring-2 focus:ring-blue-500"
                ref={moduleContentRef}
                tabIndex={-1}
                aria-labelledby={`module-title-${currentModuleIndex}`}
              >
                <h2 id={`module-title-${currentModuleIndex}`} className="sr-only">
                  {currentModule.title}
                </h2>
                <ClassNotice pathId={pathId} moduleId={currentModule.id} />
                {pathId === 'prueba_digital' && currentModule.id === 'pd_b7' && (
                  <FinalSummary userId={userId} pathId={pathId} totalModules={path.modules.length} refreshKey={`${completedModules.length}`} />
                )}
                <ModuleBadges
                  pathId={pathId}
                  moduleId={currentModule.id}
                  courseTitle={path.title}
                  userId={userId}
                  totalModules={path.modules.length}
                  completedCount={completedModules.length}
                  refreshKey={`${completedModules.length}|${groupProgress?.delivered?.length ?? 0}`}
                />
                {currentModule.content.map((block, index) => (
                  <div key={index}>
                    {renderContentBlock(block, handleQuizComplete, handleH5PComplete, { pathId, moduleId: currentModule.id, userId, canSubmit, isStaff, isAdmin, sessionCompleted: completedModules.includes(currentModuleIndex), onProgressChange: refreshStars }, handleExamPassed)}
                  </div>
                ))}
              </motion.div>
            </AnimatePresence>

            <div className="flex flex-wrap justify-end items-center gap-3 p-4">
              {isCurrentCompleted && !isStaff && (
                <ModuleFeedback userId={userId} pathId={pathId} moduleIndex={currentModuleIndex} />
              )}
              {isLastModule ? (
                <button
                  onClick={handleReset}
                  className="bg-blue-600 hover:bg-blue-500 text-white font-bold py-2 px-6 rounded-lg transition-all"
                >
                  Reiniciar Ruta
                </button>
              ) : (
                <button
                  onClick={goToNextModule}
                  disabled={!canGoNext}
                  className="bg-blue-600 hover:bg-blue-500 text-white font-bold py-2 px-6 rounded-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Siguiente Módulo
                </button>
              )}
            </div>
          </section>

          {pathId === 'artificial_intelligence' && (
            <aside className="w-full lg:w-[350px] shrink-0 flex flex-col">
              <AICourseCompanion
                currentModuleId={path.modules[currentModuleIndex].id}
                currentModuleIndex={currentModuleIndex}
                completedModules={completedModules}
                pathId={pathId}
              />
            </aside>
          )}
        </div>
      </div>
      <footer className="text-center mt-6 text-sm text-gray-500">
        <p>CERT Académico by RedCiber.org</p>
      </footer>
    </main>
  );
};

// ---------------------------------------------------------------------------
// LoadingSpinner
// ---------------------------------------------------------------------------

const LoadingSpinner: React.FC<{ message?: string }> = ({ message = 'Cargando rutas...' }) => (
  <div
    role="status"
    className="bg-gradient-to-br from-slate-900 to-gray-800 min-h-screen flex items-center justify-center"
  >
    <svg
      className="animate-spin h-10 w-10 text-blue-400 mr-3"
      xmlns="http://www.w3.org/2000/svg"
      fill="none"
      viewBox="0 0 24 24"
    >
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
      <path
        className="opacity-75"
        fill="currentColor"
        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
      />
    </svg>
    <span className="text-xl text-slate-300">{message}</span>
  </div>
);

// ---------------------------------------------------------------------------
// Path theme map
// ---------------------------------------------------------------------------

const pathThemes: Record<string, { card: string; title: string; bar: string }> = {
  cybersecurity: {
    card: 'from-blue-900/50 to-cyan-900/50 ring-cyan-700 hover:ring-cyan-500 hover:shadow-cyan-500/30',
    title: 'text-cyan-400',
    bar: 'from-cyan-500 to-blue-400',
  },
  cybercrime: {
    card: 'from-red-900/50 to-slate-900/50 ring-red-800 hover:ring-red-600 hover:shadow-red-600/30',
    title: 'text-red-400',
    bar: 'from-red-500 to-rose-400',
  },
  cybercriminology: {
    card: 'from-purple-900/50 to-indigo-900/50 ring-indigo-700 hover:ring-indigo-500 hover:shadow-indigo-500/30',
    title: 'text-indigo-400',
    bar: 'from-indigo-500 to-purple-400',
  },
  quantum_computing: {
    card: 'from-fuchsia-900/60 to-slate-900/60 ring-fuchsia-700 hover:ring-fuchsia-500 hover:shadow-fuchsia-500/30',
    title: 'text-fuchsia-400',
    bar: 'from-fuchsia-500 to-pink-400',
  },
  forensic_auditing: {
    card: 'from-green-900/50 to-gray-800/50 ring-green-800 hover:ring-green-600 hover:shadow-green-600/30',
    title: 'text-green-400',
    bar: 'from-green-500 to-emerald-400',
  },
  artificial_intelligence: {
    card: 'from-amber-900/40 to-yellow-950/40 ring-amber-700 hover:ring-amber-500 hover:shadow-amber-500/30',
    title: 'text-amber-400',
    bar: 'from-amber-500 to-yellow-400',
  },
  cert_csirt: {
    card: 'from-teal-900/50 to-slate-900/50 ring-teal-700 hover:ring-teal-500 hover:shadow-teal-500/30',
    title: 'text-teal-400',
    bar: 'from-teal-500 to-cyan-400',
  },
  cti_basico: {
    card: 'from-violet-900/50 to-slate-900/50 ring-violet-700 hover:ring-violet-500 hover:shadow-violet-500/30',
    title: 'text-violet-400',
    bar: 'from-violet-500 to-purple-400',
  },
  auditoria_ciberriesgo: {
    card: 'from-rose-900/50 to-slate-900/50 ring-rose-700 hover:ring-rose-500 hover:shadow-rose-500/30',
    title: 'text-rose-400',
    bar: 'from-rose-500 to-orange-400',
  },
  prueba_digital: {
    card: 'from-sky-900/50 to-slate-900/50 ring-sky-700 hover:ring-sky-500 hover:shadow-sky-500/30',
    title: 'text-sky-300',
    bar: 'from-sky-500 to-indigo-400',
  },
  antisuplantacion_seguros: {
    card: 'from-cyan-900/50 to-slate-900/50 ring-cyan-700 hover:ring-cyan-400 hover:shadow-cyan-500/30',
    title: 'text-cyan-300',
    bar: 'from-cyan-500 to-sky-400',
  },
  ia_farmacias: {
    card: 'from-emerald-900/50 to-slate-900/50 ring-emerald-700 hover:ring-emerald-400 hover:shadow-emerald-500/30',
    title: 'text-emerald-300',
    bar: 'from-emerald-500 to-sky-400',
  },
  ia_ofensiva_insider: {
    card: 'from-orange-900/50 to-slate-900/50 ring-orange-700 hover:ring-orange-500 hover:shadow-orange-500/30',
    title: 'text-orange-400',
    bar: 'from-orange-500 to-amber-400',
  },
  default: {
    card: 'bg-black/30 ring-slate-700 hover:ring-blue-500 hover:shadow-blue-500/30',
    title: 'text-blue-400',
    bar: 'from-blue-500 to-indigo-400',
  },
};

// ---------------------------------------------------------------------------
// LearningPathSelector — with progress and user header
// ---------------------------------------------------------------------------

interface LearningPathSelectorProps {
  paths: LearningPaths;
  onSelect: (id: string) => void;
  onLogout: () => void;
  userId: string;
  userName: string;
  isTeacher: boolean;
  onOpenTeacherDashboard: () => void;
  /** Cursos visibles pero no habilitados para este usuario → texto que se muestra en la tarjeta. */
  lockedPaths: Record<string, string>;
  /** Mensaje opcional sobre el grid de cursos (p. ej. cómo funciona la ruta del registro gratuito). */
  banner?: string;
  /** Muestra el certificado final de la ruta gratuita cuando se completan todos los cursos. */
  showRouteCertificate?: boolean;
  /** Niveles del mapa de expertise (no están en el grid, pero sus badges sí se muestran). */
  levelPaths?: LearningPaths;
  onOpenMap?: () => void;
  /** Registro gratuito: muestra la posición en el ranking de la campaña y sus reglas. */
  showCampaign?: boolean;
  /** Texto del aviso del mapa cuando los niveles no están incluidos (registro gratuito). */
  mapNote?: string;
  /** Muestra las estrellas del grupo en las tarjetas (no aplica al registro gratuito). */
  showStars?: boolean;
}

// Aviso de un día para los estudiantes de CTI (Universidad EAN) a quienes se les habilitó el curso.
const CTI_ACCESS_NOTICE_UNTIL = '2026-11-21T23:59:59-05:00';
const CTI_ACCESS_NOTICE = '🔐 Curso Fundamentos de Cyber Threat Intelligence (CTI): si no lo ve en su lista de cursos, 1) toque «Salir», 2) vuelva a entrar con su correo y contraseña y 3) recargue la página (Ctrl + F5 en Windows o Cmd + Shift + R en Mac). El curso está abierto hasta el lunes 30 de noviembre a las 23:59.';

// Cursos exclusivos de un público: solo los ve ese rol (y admin). Los demás roles no los ven,
// y quien tiene uno de estos roles ve únicamente su(s) curso(s).
const EXCLUSIVE_PATHS: Record<string, UserRole> = {
  cert_csirt: 'cert_student', // Ministerios de Hacienda (registro abierto)
  auditoria_ciberriesgo: 'auditor', // Comités de riesgo de cooperativas financieras de Antioquia
  cti_basico: 'cti_student', // Grupo de estudiantes EAN del curso de CTI
  prueba_digital: 'law_student', // Abogados, Universidad Libre (jornada del 7 de noviembre)
  antisuplantacion_seguros: 'insurance_student', // Gremio asegurador, conferencia de antisuplantación
  ia_farmacias: 'pharmacy_student', // Droguistas y farmacéuticos: taller de IA y ciberseguridad (3 h)
};

// Calendario por rol: cada curso se abre solo dentro de su ventana (hora de Colombia, UTC-5);
// fuera de ella, y cualquier curso del rol que no esté acá, se ve con 🔒. Los roles que no
// aparecen (admin, teacher, tutor, cert_student) no tienen restricción de fechas.
const COURSE_WINDOWS_BY_ROLE: Partial<Record<UserRole, Record<string, { opensAt: string; closesAt: string }>>> = {
  // Cohorte de pregrado, Universidad EAN.
  student: {
    // Cursos 1 a 3 reabiertos hasta el 20 de noviembre para que terminen y obtengan sus badges.
    cybersecurity: { opensAt: '2026-10-05T00:00:00-05:00', closesAt: '2026-11-20T23:59:59-05:00' },
    cybercrime: { opensAt: '2026-10-13T00:00:00-05:00', closesAt: '2026-11-20T23:59:59-05:00' },
    cybercriminology: { opensAt: '2026-10-20T00:00:00-05:00', closesAt: '2026-11-20T23:59:59-05:00' },
  },
  auditor: {
    auditoria_ciberriesgo: { opensAt: '2026-10-15T08:00:00-05:00', closesAt: '2026-10-22T23:59:59-05:00' },
  },
  // Abogados de la Universidad Libre: jornada de Prueba Digital del sábado 7 de noviembre (10:30 a 17:00).
  // Abierto hasta el 30 de noviembre para repasar y terminar (el registro con el código cierra el 7).
  law_student: {
    prueba_digital: { opensAt: '2026-11-06T00:00:00-05:00', closesAt: '2026-11-30T23:59:59-05:00' },
  },
  // Gremio asegurador: conferencia-taller de antisuplantación.
  insurance_student: {
    antisuplantacion_seguros: { opensAt: '2026-11-19T00:00:00-05:00', closesAt: '2026-12-31T23:59:59-05:00' },
  },
  // Droguistas y farmacéuticos: taller presencial de IA y ciberseguridad.
  pharmacy_student: {
    ia_farmacias: { opensAt: '2026-11-23T00:00:00-05:00', closesAt: '2027-01-31T23:59:59-05:00' },
  },
  // Grupo de estudiantes EAN del curso de CTI.
  cti_student: {
    cti_basico: { opensAt: '2026-10-24T00:00:00-05:00', closesAt: '2026-11-30T23:59:59-05:00' },
  },
};

// Extensiones individuales: estudiantes que se sumaron tarde y necesitan un curso abierto más tiempo.
const STUDENT_COURSE_EXTENSIONS: Record<string, Record<string, string>> = {
};

const formatCourseDate = (iso: string) =>
  new Date(iso).toLocaleDateString('es-CO', { day: 'numeric', month: 'short', timeZone: 'America/Bogota' });

/** Devuelve el texto de bloqueo del curso para el usuario, o null si está habilitado ahora. */
const getCourseLockLabel = (role: UserRole, pathId: string, now: number, email: string): string | null => {
  const windows = COURSE_WINDOWS_BY_ROLE[role];
  if (!windows) return null;
  const extendedUntil = STUDENT_COURSE_EXTENSIONS[email.toLowerCase()]?.[pathId];
  if (extendedUntil && now <= Date.parse(extendedUntil)) return null;
  const w = windows[pathId];
  if (!w) return '🔒 Próximamente';
  if (now < Date.parse(w.opensAt)) return `🔒 Disponible desde el ${formatCourseDate(w.opensAt)}`;
  if (now > Date.parse(w.closesAt)) return `🔒 Cerrado el ${formatCourseDate(w.closesAt)}`;
  return null;
};

const emptyStats: UserStats = { totalXP: 0, coursesCompleted: 0, totalModulesCompleted: 0 };

const LearningPathSelector: React.FC<LearningPathSelectorProps> = ({
  paths,
  onSelect,
  onLogout,
  userId,
  userName,
  isTeacher,
  onOpenTeacherDashboard,
  lockedPaths,
  banner,
  showRouteCertificate,
  levelPaths = {},
  onOpenMap,
  showCampaign,
  mapNote,
  showStars = false,
}) => {
  // Rutas del mapa con niveles publicados que este usuario puede cursar, p. ej. "Investigador Cibercriminal y Perito Forense Digital".
  const mapTracks = EXPERTISE_TRACKS.filter(t => t.levels.slice(1).some(l => l && l in levelPaths)).map(t => t.title);
  const mapTracksLabel = mapTracks.length > 1 ? `${mapTracks.slice(0, -1).join(', ')} y ${mapTracks[mapTracks.length - 1]}` : mapTracks[0] ?? '';
  const [stats, setStats] = useState<UserStats>(emptyStats);
  const [userProgress, setUserProgress] = useState<UserProgressMap>({});
  const [isStatsLoading, setIsStatsLoading] = useState(true);
  const [showChangePassword, setShowChangePassword] = useState(false);
  const [certificates, setCertificates] = useState<Certificate[]>([]);
  const [openCredential, setOpenCredential] = useState<{ cert: Certificate; title: string } | null>(null);
  const [issuingId, setIssuingId] = useState<string | null>(null);
  const [credentialError, setCredentialError] = useState('');
  const [groupProgress, setGroupProgress] = useState<Record<string, GroupProgress>>({});
  const firstName = userName.split(' ')[0];
  const initial = userName.charAt(0).toUpperCase();

  useEffect(() => {
    let cancelled = false;
    Promise.all([getUserStats(userId), getUserProgress(userId), getMyCertificates(userId)]).then(([s, p, c]) => {
      if (cancelled) return;
      setStats(s);
      setUserProgress(p);
      setCertificates(c);
      setIsStatsLoading(false);
      if (!showStars) return;
      // Estrellas del grupo y badges ganados con el grupo (aunque no se haya abierto la sesión).
      for (const pid of STAR_COURSES.filter(id => id in paths)) {
        getGroupProgress(pid).then(gp => { if (!cancelled && gp) setGroupProgress(prev => ({ ...prev, [pid]: gp })); }).catch(() => undefined);
      }
      for (const [mid, m] of Object.entries(MILESTONES)) {
        if (!(m.pathId in paths) || c.some(x => x.pathId === mid)) continue;
        getMilestoneStatus(mid)
          .then(st => (st?.eligible ? issueCertificate(mid) : undefined))
          .then(cert => { if (!cancelled && cert) setCertificates(prev => (prev.some(x => x.pathId === mid) ? prev : [...prev, cert])); })
          .catch(() => undefined);
      }
    });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  if (isStatsLoading) return <LoadingSpinner message="Cargando tu panel..." />;

  // Cursos terminados (todos los módulos): pueden pedir su badge.
  const completedIds = Object.entries({ ...paths, ...levelPaths })
    .filter(([id, p]) => {
      const cp = userProgress[id];
      return !!cp?.completedAt && cp.completedModules.length >= (p as LearningPathType).modules.length;
    })
    .map(([id]) => id);
  const routeDone = !!showRouteCertificate && Object.keys(paths).every(id => completedIds.includes(id));
  const achievements: { id: string; title: string }[] = [
    ...completedIds.map(id => ({ id, title: cleanCourseTitle(((paths[id] ?? levelPaths[id]) as LearningPathType).title) })),
    // Badges ya emitidos se muestran siempre, aunque el avance local no figure como terminado
    // (badges emitidos por el docente, cursos a los que luego se les agregaron módulos o que el rol ya no ve).
    ...certificates
      .filter(c => !completedIds.includes(c.pathId) && c.pathId !== ROUTE_CERTIFICATE_ID && !MILESTONES[c.pathId])
      .map(c => {
        const p = (paths[c.pathId] ?? levelPaths[c.pathId]) as LearningPathType | undefined;
        return { id: c.pathId, title: p ? cleanCourseTitle(p.title) : BADGE_TITLES[c.pathId] ?? c.pathId };
      }),
    ...(routeDone || certificates.some(c => c.pathId === ROUTE_CERTIFICATE_ID) ? [{ id: ROUTE_CERTIFICATE_ID, title: ROUTE_CERTIFICATE_TITLE }] : []),
    // Badges de alcance (p. ej. Fase 1 de CERTs y CSIRTs): se emiten desde la actividad del curso.
    ...certificates.filter(c => MILESTONES[c.pathId]).map(c => ({ id: c.pathId, title: MILESTONES[c.pathId].title })),
  ];

  // Siguiente paso hacia un badge: reclamarlo si ya terminó, o el curso empezado al que le faltan menos módulos.
  const nextStep = isTeacher ? null : (() => {
    const items = Object.entries(paths)
      .filter(([id]) => lockedPaths?.[id] === undefined && !certificates.some(c => c.pathId === id))
      .map(([id, p]) => {
        const total = (p as LearningPathType).modules.length;
        const cp = userProgress[id];
        const done = cp?.completedModules.length ?? 0;
        return { id, title: cleanCourseTitle((p as LearningPathType).title), total, done, finished: !!cp?.completedAt && done >= total };
      });
    const claim = items.find(i => i.finished);
    if (claim) return { ...claim, left: 0 };
    const next = items.filter(i => i.done > 0).sort((a, b) => (a.total - a.done) - (b.total - b.done))[0];
    return next ? { ...next, left: Math.max(next.total - next.done, 0) } : null;
  })();

  const openOrIssue = async (id: string, title: string) => {
    setCredentialError('');
    const existing = certificates.find(c => c.pathId === id);
    if (existing) { setOpenCredential({ cert: existing, title }); return; }
    setIssuingId(id);
    try {
      const cert = await issueCertificate(id);
      setCertificates(prev => [...prev, cert]);
      setOpenCredential({ cert, title });
    } catch (err) {
      setCredentialError((err as Error).message);
    } finally {
      setIssuingId(null);
    }
  };

  return (
    <div className="bg-gradient-to-br from-slate-900 to-gray-800 min-h-screen text-white font-sans flex flex-col">
      {/* ── Sticky header ── */}
      <header className="sticky top-0 z-20 border-b border-slate-700/40 bg-slate-900/80 backdrop-blur-sm">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 shrink-0">
            <span className="text-lg font-bold tracking-tight">CERT Académico</span>
            <span className="text-blue-400 text-sm hidden sm:block">by RedCiber.org</span>
          </div>
          <div className="flex items-center gap-3 flex-wrap justify-end">
            {/* XP badge */}
            <div className="flex items-center gap-1.5 bg-amber-500/10 border border-amber-500/20 rounded-full px-3 py-1.5">
              <span className="text-amber-400 text-xs">⚡</span>
              <span className="text-amber-300 font-bold text-xs">{stats.totalXP} XP</span>
            </div>
            {/* Courses completed */}
            {stats.coursesCompleted > 0 && (
              <div className="hidden md:flex items-center gap-1 text-slate-400 text-xs">
                <span>🎓</span>
                <span>{stats.coursesCompleted} completado{stats.coursesCompleted !== 1 ? 's' : ''}</span>
              </div>
            )}
            {/* Avatar + logout */}
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center text-white font-bold text-sm shrink-0">
                  {initial}
                </div>
                <span className="text-sm font-medium text-slate-200 hidden md:block">{userName}</span>
              </div>
              {isTeacher && (
                <button
                  onClick={onOpenTeacherDashboard}
                  className="text-xs text-teal-300 hover:text-white border border-teal-700/60 hover:border-teal-500 bg-teal-500/10 rounded-lg px-3 py-1.5 transition-all"
                >
                  📊 Panel Docente
                </button>
              )}
              <button
                onClick={() => setShowChangePassword(true)}
                className="text-xs text-slate-400 hover:text-white border border-slate-700 hover:border-slate-500 rounded-lg px-3 py-1.5 transition-all"
              >
                🔑 Contraseña
              </button>
              <button
                onClick={onLogout}
                className="text-xs text-slate-400 hover:text-white border border-slate-700 hover:border-slate-500 rounded-lg px-3 py-1.5 transition-all"
              >
                Salir
              </button>
            </div>
          </div>
        </div>
      </header>
      {showChangePassword && <ChangePasswordModal onClose={() => setShowChangePassword(false)} />}

      {/* ── Main content ── */}
      <main className="flex-grow max-w-7xl mx-auto w-full px-6 py-10">
        {/* Welcome */}
        <div className="mb-10">
          <h1 className="text-3xl font-bold text-white">
            {stats.totalModulesCompleted > 0 ? `Bienvenido de vuelta, ${firstName} 👋` : `Hola, ${firstName} 👋`}
          </h1>
          <p className="text-slate-400 mt-2 text-base">
            {stats.totalModulesCompleted > 0
              ? `Has completado ${stats.totalModulesCompleted} módulo${stats.totalModulesCompleted !== 1 ? 's' : ''} en total · ${stats.totalXP} XP acumulados.`
              : 'Elige una ruta de aprendizaje para comenzar tu formación en ciberseguridad.'}
          </p>
        </div>

        {banner && (
          <p className="mb-6 text-sm text-emerald-200 bg-emerald-500/10 border border-emerald-500/30 rounded-xl px-4 py-3">{banner}</p>
        )}

        {(() => {
          const msg = currentCampaignMessage();
          if (!msg) return null;
          const left = campaignDaysLeft();
          return (
            <div className="mb-4 flex items-start gap-3 rounded-2xl border border-sky-500/30 bg-sky-500/10 px-5 py-3" role="status">
              <span className="text-xl leading-none mt-0.5" aria-hidden="true">💬</span>
              <p className="text-sm text-slate-200 min-w-0">
                <span className="font-bold text-white">{msg.title}.</span> {msg.text}
                <span className="block text-xs text-sky-300 mt-0.5">{left === 1 ? 'Queda 1 día' : `Quedan ${left} días`} de campaña.</span>
              </p>
            </div>
          );
        })()}

        {nextStep && (
          <div className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-amber-400/40 bg-amber-500/10 px-5 py-4">
            <div className="min-w-0">
              <p className="text-xs font-bold uppercase tracking-widest text-amber-300">🏅 Tu próximo badge</p>
              <p className="text-base font-semibold text-white [overflow-wrap:anywhere]">
                {nextStep.finished
                  ? `Terminaste «${nextStep.title}»: tu badge está listo.`
                  : nextStep.left > 0
                    ? `Te ${nextStep.left === 1 ? 'falta 1 módulo' : `faltan ${nextStep.left} módulos`} para tu badge de «${nextStep.title}».`
                    : `Solo te falta cerrar «${nextStep.title}» para obtener tu badge.`}
              </p>
              <p className="text-sm text-slate-300">Vas en {Math.min(nextStep.done, nextStep.total)} de {nextStep.total} módulos.</p>
            </div>
            <button type="button" disabled={issuingId === nextStep.id}
              onClick={() => (nextStep.finished ? openOrIssue(nextStep.id, nextStep.title) : onSelect(nextStep.id))}
              className="shrink-0 rounded-xl bg-amber-400 px-4 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-300 disabled:opacity-60">
              {nextStep.finished ? (issuingId === nextStep.id ? 'Emitiendo…' : 'Obtener mi badge') : 'Continuar →'}
            </button>
          </div>
        )}

        {isCampaignOpen() ? <BlackFridayCard userId={userId} hasBadge={certificates.length > 0} /> : showCampaign && <CampaignRankCard />}
        {isCampaignOpen() && <ScoreboardCard />}

        {onOpenMap && (
          <button
            onClick={onOpenMap}
            className="w-full mb-8 text-left rounded-2xl p-5 bg-gradient-to-r from-sky-900/60 via-indigo-900/50 to-rose-900/40 border border-sky-500/30 hover:border-sky-400 transition-colors flex flex-col md:flex-row md:items-center justify-between gap-3"
          >
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-sky-300 mb-1">✨ Nuevo · Mapa de expertise</p>
              <p className="text-lg font-bold text-white">Avanza de Básico a Avanzado: ya disponible {mapTracksLabel}</p>
              <p className="text-sm text-slate-300">{mapNote ?? 'Laboratorios prácticos, retos tipo CTF y exámenes por nivel. Cada nivel aprobado te da un badge.'}</p>
            </div>
            <span className="shrink-0 bg-sky-600 text-white font-bold text-sm rounded-xl px-4 py-2.5">🗺️ Ver mi mapa →</span>
          </button>
        )}

        {/* Course grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {Object.entries(paths).map(([id, path]) => {
            const typedPath = path as LearningPathType;
            const theme = pathThemes[id] || pathThemes.default;
            const cp = userProgress[id];
            const completedCount = cp?.completedModules.length ?? 0;
            const totalCount = typedPath.modules.length;
            const pct = Math.round((completedCount / totalCount) * 100);
            // Si a un curso terminado se le agregan módulos, vuelve a mostrarse como pendiente.
            const isDone = !!cp?.completedAt && completedCount >= totalCount;
            const started = completedCount > 0;
            const lastAccessed = cp ? formatRelativeTime(cp.lastAccessedAt) : null;
            const lockLabel = lockedPaths[id];
            const isPathLocked = lockLabel !== undefined;

            let courseXP = completedCount * 10 + (isDone ? 50 : 0);
            if (cp) for (const s of Object.values<ModuleScore>(cp.scores)) courseXP += s.score;

            return (
              <motion.button
                key={id}
                onClick={() => !isPathLocked && onSelect(id)}
                disabled={isPathLocked}
                className={`bg-gradient-to-br p-6 rounded-2xl shadow-lg transition-all duration-300 text-left flex flex-col h-full ring-1 relative overflow-hidden ${theme.card} ${isPathLocked ? 'opacity-50 grayscale cursor-not-allowed' : ''}`}
                whileHover={isPathLocked ? undefined : { y: -5 }}
                aria-label={isPathLocked ? `Curso aún no habilitado: ${typedPath.title}` : `${started ? 'Continuar' : 'Iniciar'} la ruta: ${typedPath.title}`}
              >
                {isDone && (
                  <span className="absolute top-3 right-3 bg-emerald-500/20 border border-emerald-500/30 rounded-full px-2.5 py-0.5 text-[10px] font-bold text-emerald-400 uppercase tracking-wider">
                    ✓ Completado
                  </span>
                )}

                {PARTNER_LOGOS[id] && (
                  <span className="self-start inline-flex items-center gap-2 bg-white rounded-lg px-2.5 py-1 mb-3">
                    <span className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider">{PARTNER_LOGOS[id].label}</span>
                    <img src={PARTNER_LOGOS[id].src} alt={PARTNER_LOGOS[id].alt} className="h-5 w-auto" />
                  </span>
                )}
                {id === QTC_ALLIANCE.courseId && (
                  <span className="self-start mb-3 rounded-full border border-fuchsia-400/40 bg-fuchsia-500/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-fuchsia-200">
                    En alianza con {QTC_ALLIANCE.short}
                  </span>
                )}
                <h2 className={`text-xl font-bold mb-2 ${isDone ? 'pr-24' : ''} ${theme.title}`}>
                  {typedPath.title}
                </h2>
                <p className="text-slate-300 text-sm flex-grow mb-5 leading-relaxed">
                  {typedPath.description}
                </p>

                {/* Progress bar */}
                <div className="mb-4">
                  <div className="flex justify-between text-xs text-slate-400 mb-1.5">
                    <span>{completedCount} de {totalCount} módulos</span>
                    <span className="font-semibold">{pct}%</span>
                  </div>
                  <div className="w-full h-1.5 bg-black/30 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full bg-gradient-to-r transition-all duration-700 ${isDone ? 'from-emerald-500 to-green-400' : theme.bar}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>

                {/* Estrellas del grupo por sesión */}
                {showStars && STAR_COURSES.includes(id) && !isPathLocked && (() => {
                  const gp = groupProgress[id];
                  const sessions = typedPath.modules
                    .map((m, i) => ({ m, i }))
                    .filter(({ m }) => m.content.some(c => c.type === 'activity' && !!c.deliverable));
                  if (!gp || sessions.length === 0) return null;
                  if (!gp.group) {
                    return <p className="text-xs text-amber-200 bg-black/20 rounded-lg px-3 py-2 mb-4">👥 Elige tu grupo en la primera actividad para ganar estrellas.</p>;
                  }
                  const rows = sessions.map(({ m, i }) => ({
                    n: i + 1,
                    earned: [!!cp?.completedModules.includes(i), gp.delivered.includes(m.id), gp.starred.includes(m.id)],
                  }));
                  const total = rows.reduce((a, row) => a + row.earned.filter(Boolean).length, 0);
                  return (
                    <div className="bg-black/20 rounded-lg px-3 py-2 mb-4">
                      <p className="flex justify-between text-xs text-slate-300 mb-1">
                        <span>👥 Grupo {gp.group} · estrellas</span>
                        <span className="text-amber-300 font-bold">★ {total} de {rows.length * 3}</span>
                      </p>
                      <div className="flex flex-wrap gap-x-3 gap-y-0.5">
                        {rows.map(row => (
                          <span key={row.n} className="text-[11px] text-slate-400 whitespace-nowrap">S{row.n} <Stars size="text-xs" earned={row.earned} /></span>
                        ))}
                      </div>
                    </div>
                  );
                })()}

                {/* Footer */}
                <div className="flex justify-between items-center text-xs text-slate-400 mb-4">
                  <span>⚡ {courseXP} XP</span>
                  {lastAccessed ? (
                    <span>🕐 {lastAccessed}</span>
                  ) : (
                    <div className="flex items-center gap-1">
                      <div className="w-3.5 h-3.5"><CalendarIcon /></div>
                      <span>{typedPath.lastUpdated}</span>
                    </div>
                  )}
                </div>

                {/* CTA */}
                <div
                  className={`py-2 px-4 rounded-xl text-center text-sm font-bold transition-colors ${
                    isPathLocked
                      ? 'bg-black/20 text-slate-500'
                      : isDone
                      ? 'bg-emerald-600/20 text-emerald-300'
                      : started
                      ? 'bg-blue-600/20 text-blue-300'
                      : 'bg-white/5 text-slate-300'
                  }`}
                >
                  {isPathLocked ? lockLabel : isDone ? '🔄 Repasar' : started ? '▶ Continuar' : '🚀 Comenzar'}
                </div>
              </motion.button>
            );
          })}
        </div>

        {/* Badges y certificados */}
        {achievements.length > 0 && (
          <section className="mt-12">
            <h2 className="text-xl font-bold mb-1">🎖️ Mis badges y certificados</h2>
            <p className="text-slate-400 text-sm mb-4">Cada curso terminado te da un badge verificable y un certificado descargable.</p>
            {credentialError && <p className="text-rose-400 text-sm bg-rose-500/10 border border-rose-500/20 rounded-lg px-3 py-2.5 mb-4">{credentialError}</p>}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {achievements.map(a => {
                const issued = certificates.some(c => c.pathId === a.id);
                return (
                  <button
                    key={a.id}
                    onClick={() => openOrIssue(a.id, a.title)}
                    disabled={issuingId !== null}
                    className={`text-left rounded-xl px-3 py-3 border transition-colors disabled:opacity-60 flex items-center gap-3 ${
                      a.id === ROUTE_CERTIFICATE_ID
                        ? 'bg-amber-500/15 border-amber-500/40 hover:bg-amber-500/25'
                        : 'bg-slate-800/60 border-slate-700 hover:border-slate-500'
                    }`}
                  >
                    <span className={`shrink-0 ${issued ? '' : 'opacity-40 grayscale'}`} aria-hidden="true">
                      <BadgeSvg pathId={a.id} title={a.title} year={new Date().getFullYear().toString()} size={52} />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold text-white">{a.id === ROUTE_CERTIFICATE_ID ? '🏆 ' : ''}{a.title}</span>
                      <span className="block text-xs text-slate-400 mt-1">
                        {issuingId === a.id ? 'Emitiendo…' : issued ? 'Ver badge y certificado →' : '✨ Obtener mi badge →'}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        <AchievementWall />
      </main>
      {openCredential && <CredentialModal cert={openCredential.cert} title={openCredential.title} onClose={() => setOpenCredential(null)} />}

      <footer className="text-center py-5 text-sm text-gray-500 border-t border-slate-800">
        CERT Académico by RedCiber.org · {new Date().getFullYear()}
      </footer>
    </div>
  );
};

// ---------------------------------------------------------------------------
// App
// ---------------------------------------------------------------------------

const App: React.FC = () => {
  const [currentUser, setCurrentUser] = useState<SessionUser | null>(null);
  const [isAuthChecked, setIsAuthChecked] = useState(false);
  const [selectedPathId, setSelectedPathId] = useState<string | null>(null);
  const [showTeacherDashboard, setShowTeacherDashboard] = useState(false);
  const [learningPaths, setLearningPaths] = useState<LearningPaths | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  // Reloj para que los cursos con fecha se abran/cierren solos sin recargar la página.
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(t);
  }, []);

  // Progreso del usuario para los desbloqueos (ruta gratuita secuencial y niveles del mapa de
  // expertise). Se recarga cada vez que se vuelve al grid o al mapa.
  const [routeProgress, setRouteProgress] = useState<UserProgressMap>({});
  const [showMap, setShowMap] = useState(false);
  // Badges publicados (LinkedIn o Muro de logros): publicar el de un nivel abre el siguiente.
  const [publications, setPublications] = useState<Record<string, MyPublication>>({});
  const [publishTarget, setPublishTarget] = useState<{ pathId: string; nextId: string } | null>(null);
  // Rutas cuyas páginas de LinkedIn el usuario declaró seguir (requisito de TRACK_REQUIREMENTS[].follows).
  const [followedTracks, setFollowedTracks] = useState<Set<string>>(new Set());
  const isFreeStudent = currentUser?.role === 'free_student';
  useEffect(() => {
    if (!currentUser || selectedPathId) return;
    let cancelled = false;
    getUserProgress(currentUser.id).then(p => { if (!cancelled) setRouteProgress(p); });
    getMyPublications(currentUser.id).then(p => { if (!cancelled) setPublications(p); });
    const followTracks = Object.keys(TRACK_REQUIREMENTS).filter(t => TRACK_REQUIREMENTS[t].follows?.length);
    Promise.all(followTracks.map(t => getFollowDeclaration(currentUser.id, t).then(ok => (ok ? t : null)).catch(() => null)))
      .then(ids => { if (!cancelled) setFollowedTracks(new Set(ids.filter((t): t is string => !!t))); });
    return () => { cancelled = true; };
  }, [currentUser, selectedPathId]);

  useEffect(() => {
    getSession()
      .then(setCurrentUser)
      .catch(err => console.error('Failed to restore session:', err))
      .finally(() => setIsAuthChecked(true));
  }, []);

  useEffect(() => {
    fetchLearningPaths()
      .then(paths => {
        setLearningPaths(paths);
        const params = new URLSearchParams(window.location.search);
        const topic = params.get('topic');
        if (topic && topic in paths) setSelectedPathId(topic);
      })
      .catch(err => console.error('Failed to fetch learning paths:', err))
      .finally(() => setIsLoading(false));
  }, []);

  const handleLogin = (user: SessionUser) => setCurrentUser(user);

  const handleLogout = () => {
    logoutUser().catch(err => console.error('Failed to log out:', err));
    setCurrentUser(null);
    setSelectedPathId(null);
    setShowTeacherDashboard(false);
  };

  // Páginas públicas (no requieren sesión): verificación de credenciales y política de datos.
  const publicParams = new URLSearchParams(window.location.search);
  const verifyCode = publicParams.get('verificar');
  if (verifyCode) return <VerifyView code={verifyCode} />;
  if (publicParams.has('politica-datos')) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-gray-900 p-4 md:p-8">
        <div className="max-w-3xl mx-auto bg-slate-900 border border-slate-700 rounded-2xl p-6 md:p-8">
          <PrivacyPolicyContent />
        </div>
      </div>
    );
  }

  if (!isAuthChecked) return <LoadingSpinner message="Verificando sesión..." />;

  if (!currentUser) return <LoginView onLogin={handleLogin} />;

  if (isLoading) return <LoadingSpinner />;

  if (!learningPaths) {
    return (
      <div className="bg-gradient-to-br from-slate-900 to-gray-800 min-h-screen flex items-center justify-center text-white text-center p-8">
        Error al cargar el contenido. Recarga la página.
      </div>
    );
  }

  const isAdmin = currentUser.role === 'admin';
  // Aviso de hoy para el curso CTI: quien recibió el permiso debe salir y volver a entrar para verlo.
  const showCtiNotice = Date.now() <= Date.parse(CTI_ACCESS_NOTICE_UNTIL) &&
    (currentUser.role === 'cti_student' || (currentUser.grants ?? []).includes('cti_basico'));
  const hasExclusivePaths = Object.values(EXCLUSIVE_PATHS).includes(currentUser.role);
  // Permisos individuales (course_grants): 'general' abre todos los cursos no exclusivos, y un id
  // exclusivo (p. ej. cert_csirt) abre ese curso. Los cursos habilitados así no tienen calendario.
  const grants = currentUser.grants ?? [];
  const isGranted = (id: string) => grants.includes(id) || (grants.includes('general') && !(id in EXCLUSIVE_PATHS));
  // Se filtra acá (no solo en el grid) para que tampoco se pueda entrar por URL directa (?topic=...).
  // Admin ve todo; un rol con cursos exclusivos ve solo esos; el resto ve todo menos los exclusivos.
  // Registro gratuito: solo la ruta FREE_ROUTE, en su orden (CERTs/CSIRTs al final).
  // Los niveles Intermedio/Avanzado del mapa de expertise no van en el grid: se abren desde el mapa.
  // Cursos de la cohorte del usuario (regla de siempre): ahí funcionan el muro, los grupos y las entregas.
  const cohortPaths: LearningPaths = isFreeStudent
    ? Object.fromEntries(FREE_ROUTE.filter(id => id in learningPaths).map(id => [id, learningPaths[id]]))
    : Object.fromEntries(
        (Object.entries(learningPaths) as [string, LearningPathType][]).filter(([id]) =>
          !(id in LEVEL_PATHS) &&
          (isAdmin || isGranted(id) || (hasExclusivePaths ? EXCLUSIVE_PATHS[id] === currentUser.role : !(id in EXCLUSIVE_PATHS))),
        ),
      );
  // Campaña Black Friday (hasta el 31 de enero): además, los dos cursos especiales (Droguerías y Antisuplantación).
  const campaign = isCampaignOpen(now);
  const visiblePaths: LearningPaths = campaign
    ? {
        ...cohortPaths,
        ...Object.fromEntries(CAMPAIGN_OPEN_COURSES.filter(id => id in learningPaths).map(id => [id, learningPaths[id]])),
      }
    : cohortPaths;
  const isCampaignExtra = (id: string) => campaign && !(id in cohortPaths);

  const isPathComplete = (id: string) => {
    const cp = routeProgress[id];
    const p = learningPaths[id];
    return !!cp?.completedAt && !!p && cp.completedModules.length >= p.modules.length;
  };
  // Niveles del mapa visibles para este usuario (su Básico es visible) y si están desbloqueados.
  const levelPaths: LearningPaths = Object.fromEntries(
    Object.entries(LEVEL_PATHS)
      .filter(([id, lv]) => id in learningPaths && lv.track.levels[0] in visiblePaths)
      .map(([id]) => [id, learningPaths[id]]),
  );
  // Cada nivel se abre al terminar el anterior. El registro gratuito solo incluye los Básicos.
  // Además, el badge del nivel anterior debe estar publicado (salvo quien ya había empezado este nivel).
  const publishedSet = new Set((Object.values(publications) as MyPublication[]).filter(p => !p.revoked).map(p => p.pathId));
  // Algunas rutas piden además seguir páginas de LinkedIn y pueden abrirse al registro gratuito (TRACK_REQUIREMENTS).
  const isLevelUnlocked = (id: string) => {
    if (isAdmin) return true;
    const { track, prerequisite } = LEVEL_PATHS[id];
    const req = TRACK_REQUIREMENTS[track.id] ?? {};
    const started = !!routeProgress[id];
    return (!isFreeStudent || !!req.openToFree) && isPathComplete(prerequisite) &&
      (publishedSet.has(prerequisite) || started) &&
      (!req.follows?.length || followedTracks.has(track.id) || started);
  };
  // El mapa se ofrece solo si el usuario tiene al menos una ruta con niveles ya publicados.
  const hasMap = EXPERTISE_TRACKS.some(t => t.levels[0] in visiblePaths && t.levels.slice(1).some(l => l && l in levelPaths));

  if (showTeacherDashboard) {
    return (
      <TeacherDashboard
        paths={{ ...visiblePaths, ...levelPaths }}
        onExit={() => setShowTeacherDashboard(false)}
        isAdmin={isAdmin}
        viewerName={currentUser.name}
      />
    );
  }

  // Roles con calendario (ver COURSE_WINDOWS_BY_ROLE): fuera de su ventana el curso se ve con 🔒.
  const lockedPaths: Record<string, string> = {};
  for (const id of Object.keys(visiblePaths)) {
    // Los cursos que abre la campaña no tienen calendario de cohorte.
    const label = isGranted(id) || isCampaignExtra(id) || (campaign && CAMPAIGN_OPEN_COURSES.includes(id))
      ? null
      : getCourseLockLabel(currentUser.role, id, now, currentUser.email);
    if (label) lockedPaths[id] = label;
  }
  // Ruta secuencial del registro gratuito: cada curso se desbloquea al terminar el anterior
  // (los cursos de aliados que abre la campaña quedan libres).
  if (isFreeStudent) {
    const routeIds = Object.keys(cohortPaths);
    routeIds.forEach((id, i) => {
      if (i === 0) return;
      const prevId = routeIds[i - 1];
      const prev = routeProgress[prevId];
      const prevDone = !!prev?.completedAt && prev.completedModules.length >= visiblePaths[prevId].modules.length;
      if (!prevDone) lockedPaths[id] = `🔒 Termina el curso ${i} para desbloquear`;
    });
  }

  const canOpenSelected =
    !!selectedPathId &&
    ((selectedPathId in visiblePaths && !(selectedPathId in lockedPaths)) ||
      (selectedPathId in levelPaths && isLevelUnlocked(selectedPathId)));

  if (!canOpenSelected && showMap && hasMap) {
    return (
      <>
      <ExpertiseMapView
        allPaths={learningPaths}
        visibleBase={new Set(Object.keys(visiblePaths))}
        baseLocks={lockedPaths}
        progress={routeProgress}
        isAdmin={isAdmin}
        levelLockReason={isFreeStudent ? 'No incluido en el registro gratuito' : undefined}
        published={publishedSet}
        followedTracks={followedTracks}
        onPublish={(pathId, nextId) => setPublishTarget({ pathId, nextId })}
        onSelect={setSelectedPathId}
        onClose={() => setShowMap(false)}
      />
      {publishTarget && (
        <PublishBadgeModal
          pathId={publishTarget.pathId}
          title={cleanCourseTitle(learningPaths[publishTarget.pathId]?.title ?? '')}
          nextTitle={cleanCourseTitle(learningPaths[publishTarget.nextId]?.title ?? '')}
          onClose={() => setPublishTarget(null)}
          onPublished={pid => {
            setPublications(prev => ({ ...prev, [pid]: { pathId: pid, channel: 'linkedin', createdAt: new Date().toISOString(), revoked: false } }));
            const next = publishTarget.nextId;
            setPublishTarget(null);
            setSelectedPathId(next);
          }}
        />
      )}
      </>
    );
  }

  if (!canOpenSelected) {
    return (
      <LearningPathSelector
        paths={visiblePaths}
        onSelect={setSelectedPathId}
        onLogout={handleLogout}
        userId={currentUser.id}
        userName={currentUser.name}
        isTeacher={currentUser.role === 'teacher' || currentUser.role === 'tutor' || isAdmin}
        onOpenTeacherDashboard={() => setShowTeacherDashboard(true)}
        lockedPaths={lockedPaths}
        showRouteCertificate={isFreeStudent}
        levelPaths={levelPaths}
        onOpenMap={hasMap ? () => setShowMap(true) : undefined}
        showCampaign={isFreeStudent}
        showStars={!isFreeStudent}
        mapNote={isFreeStudent ? 'Tus 7 cursos gratuitos son el Nivel Básico de cada ruta. Mira el camino completo: los niveles Intermedio y Avanzado no están incluidos en el registro gratuito.' : undefined}
        banner={isFreeStudent ? '🎁 Registro gratuito (22 de octubre – 3 de noviembre): completa los 7 cursos iniciales en orden, desde Fundamentos de Ciberseguridad hasta CERTs y CSIRTs. Cada curso terminado te da un badge verificable, y al completar los 7 obtienes tu certificado final. Los 50 mejores puntajes al 3 de noviembre acceden gratis al curso de creación de agentes defensivos y ofensivos en ciberseguridad.' : showCtiNotice ? CTI_ACCESS_NOTICE : undefined}
      />
    );
  }

  const selectedPath = visiblePaths[selectedPathId!] ?? levelPaths[selectedPathId!];
  return (
    <LearningPathView
      path={selectedPath}
      pathId={selectedPathId!}
      onExit={() => setSelectedPathId(null)}
      userId={currentUser.id}
      unlockAll={isAdmin || isFreeStudent}
      isAdmin={isAdmin}
      isStaff={isAdmin || currentUser.role === 'teacher' || currentUser.role === 'tutor'}
      // Grupos y archivos: solo la cohorte del curso (la campaña abre el estudio, no los grupos).
      canSubmit={!isFreeStudent && selectedPathId! in cohortPaths}
      // Excepción: durante la campaña, el muro de los cursos de aliados se abre a quien los estudia (Reto del Muro).
      inCohort={isAdmin || selectedPathId! in cohortPaths || (isCampaignOpen() && CAMPAIGN_OPEN_COURSES.includes(selectedPathId!))}
    />
  );
};

// Ensures framer-motion is hydrated before rendering
const FramerMotionWrapper: React.FC = () => {
  const [hydrated, setHydrated] = React.useState(false);
  React.useEffect(() => { setHydrated(true); }, []);
  if (!hydrated) return null;
  return <App />;
};

export default FramerMotionWrapper;
