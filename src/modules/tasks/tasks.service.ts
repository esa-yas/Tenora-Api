import { v4 as uuidv4 } from 'uuid';
import { db } from '../../database/store';
import { Task, TaskStatus } from '../../database/types';
import { BadRequestError, NotFoundError } from '../../utils/errors';
import { paginate, parsePaginationParams, PaginatedResult } from '../../utils/pagination';
import { CreateTaskInput, UpdateTaskInput } from './tasks.validation';

/**
 * Task management service.
 * Handles CRUD operations, assignment, and status tracking.
 */
export class TasksService {
  /**
   * Create a new task within an organization.
   */
  create(orgId: string, userId: string, input: CreateTaskInput): Task {
    // If assignee is specified, verify they're an org member
    if (input.assigneeId) {
      const membership = db.findOrgMember(orgId, input.assigneeId);
      if (!membership) {
        throw new BadRequestError('Assignee is not a member of this organization');
      }
    }

    const taskId = uuidv4();
    const now = new Date();

    const task: Task = {
      id: taskId,
      orgId,
      title: input.title,
      description: input.description || '',
      status: 'todo',
      assigneeId: input.assigneeId || null,
      createdBy: userId,
      completedAt: null,
      createdAt: now,
      updatedAt: now,
    };

    db.tasks.set(taskId, task);
    return task;
  }

  /**
   * List tasks for an organization with pagination.
   */
  list(orgId: string, query: { page?: string; limit?: string; status?: string }): PaginatedResult<Task> {
    let tasks = db.getOrgTasks(orgId);

    // Filter by status if provided
    if (query.status) {
      tasks = tasks.filter((t) => t.status === query.status);
    }

    // Sort by creation date (newest first)
    tasks.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

    const params = parsePaginationParams(query);
    return paginate(tasks, params);
  }

  /**
   * Get a single task by ID.
   */
  getById(orgId: string, taskId: string): Task {
    const task = db.tasks.get(taskId);
    if (!task || task.orgId !== orgId) {
      throw new NotFoundError('Task not found');
    }
    return task;
  }

  /**
   * Update a task.
   */
  updateTask(orgId: string, taskId: string, input: UpdateTaskInput): Task {
    const task = db.tasks.get(taskId);
    if (!task || task.orgId !== orgId) {
      throw new NotFoundError('Task not found');
    }

    // Update title
    if (input.title !== undefined) {
      task.title = input.title;
    }

    // Update description
    if (input.description !== undefined) {
      task.description = input.description;
    }

    if (input.status !== undefined) {
      if (input.status === 'done') {
        task.completedAt = new Date();
      } else {
        task.completedAt = null;
      }
    }

    // Validate and update assignee
    if (input.assigneeId !== undefined) {
      if (input.assigneeId !== null) {
        const membership = db.findOrgMember(orgId, input.assigneeId);
        if (!membership) {
          throw new BadRequestError('Assignee is not a member of this organization');
        }
      }
      task.assigneeId = input.assigneeId;
    }

    if (input.status !== undefined) {
      task.status = input.status;
    }

    task.updatedAt = new Date();
    return task;
  }

  /**
   * Delete a task.
   */
  delete(orgId: string, taskId: string): void {
    const task = db.tasks.get(taskId);
    if (!task || task.orgId !== orgId) {
      throw new NotFoundError('Task not found');
    }
    db.tasks.delete(taskId);
  }
}

export const tasksService = new TasksService();
