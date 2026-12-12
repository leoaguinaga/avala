import path from "node:path";

export const AUTH_DIR = path.resolve(__dirname, ".auth");

export const AUTH_FILES = {
  owner: path.join(AUTH_DIR, "owner.json"),
  admin2: path.join(AUTH_DIR, "admin2.json"),
  teacher: path.join(AUTH_DIR, "teacher.json"),
  student: path.join(AUTH_DIR, "student.json"),
  student2: path.join(AUTH_DIR, "student2.json"),
} as const;
