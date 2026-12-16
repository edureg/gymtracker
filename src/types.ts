export type SupersetGroup = {
  id: string;
  name: string;
  rounds: number;
  notes?: string;
};

export type DropSetEntry = {
  reps?: number | string;
  weight?: number | string;
};

export type Exercise = {
  id: string;
  name: string;
  notes: string;
  sets: number;
  rephs?: string;
  hasTime?: boolean;
  isActive?: boolean;
  supersetId?: string;
  targetWeight?: string;
  targetReps?: string;
  dropSets?: number[];
  warmupSets?: number;
  warmupNotes?: string;
};

export type Routine = {
  id: string;
  title: string;
  exercises: Exercise[];
  supersets?: Record<string, SupersetGroup>;
  archived?: boolean;
  group?: string;
};

export type RoutineConfig = Record<string, Routine>;

export type SetData = {
  reps?: number | string;
  weight?: number | string;
  time?: number | string;
  done?: boolean;
  drops?: DropSetEntry[];
};

export type ExerciseLog = {
  note?: string;
  warmups?: Record<number, SetData>;
  [setIdx: number]: SetData | string | Record<number, SetData> | undefined;
};

export type DayLog = {
  _day_note_?: string;
  calories?: string;
  duration?: string;
  avgHeartRate?: string;
  maxHeartRate?: string;
  routineId?: string;
  [exId: string]: any;
};
