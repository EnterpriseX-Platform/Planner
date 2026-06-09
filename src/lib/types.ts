export type PersonDTO = {
  id: string;
  name: string;
  skills: string | null;
  color: string | null;
  teamId: string | null;
  createdAt: string;
};

export type TeamDTO = {
  id: string;
  name: string;
  color: string | null;
  departmentId: string;
  departmentName: string;
};

export type TagDTO = {
  id: string;
  name: string;
  color: string | null;
  kind: string | null;
  leadIds: string[];
};

export type AssignmentDTO = {
  id: string;
  taskId: string;
  personId: string;
  role: string;
  amount: number;
  person: PersonDTO;
};

export type TaskDTO = {
  id: string;
  title: string;
  description: string | null;
  startAt: string;
  endAt: string;
  status: string;
  color: string | null;
  parentId: string | null;
  storyPoints: number | null;
  complexity: string | null;
  priority: string | null;
  estimateHours: number | null;
  progress: number;
  planeIssueUrl: string | null;
  planeIssueUrls: string[];
  assignments: AssignmentDTO[];
  tags: { taskId: string; tagId: string; tag: TagDTO }[];
  createdAt: string;
  updatedAt: string;
};

export type ModuleDTO = {
  id: string;
  name: string;
  color: string | null;
  projectId: string;
};

export type ProjectDTO = {
  id: string;
  name: string;
  color: string | null;
  planeWorkspace?: string | null;
  planeProjectId?: string | null;
  modules: ModuleDTO[];
};

export type TimeOffDTO = {
  id: string;
  personId: string;
  type: string;
  startAt: string;
  endAt: string;
  note: string | null;
};

export type HolidayDTO = {
  id: string;
  date: string;
  name: string;
};

export type CommentDTO = {
  id: string;
  taskId: string;
  authorUserId: string;
  authorName: string;
  body: string;
  createdAt: string;
  updatedAt: string;
};

export type ActivityDTO = {
  id: string;
  action: string;
  entityType: string;
  entityId: string;
  actor: string;
  actorUserId: string;
  diff: unknown | null;
  createdAt: string;
};

export type WorkspaceDTO = {
  id: string;
  name: string;
  slug: string;
  role: "OWNER" | "ADMIN" | "MANAGER" | "MEMBER" | "VIEWER";
};

export type SessionUserDTO = {
  id: string;
  email: string;
  name: string | null;
  image: string | null;
};

export type DependencyDTO = {
  id: string;
  fromTaskId: string;
  toTaskId: string;
  type: string;
};

export const ROLES = ["Lead", "Developer", "Tester", "Designer", "PO", "Consultant", "Other"] as const;
export type Role = typeof ROLES[number];
