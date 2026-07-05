import { z } from "zod";

// Zod schemas for input validation
export const RouteListArgsSchema = z.object({
    company: z.string().optional().describe("Filter by company name"),
    dataset_id: z.string().optional().describe("Filter by dataset ID"),
    skip: z.number().optional().describe("Number of records to skip for pagination (default: 0)"),
    limit: z.number().optional().describe("Maximum number of records to return (default: 100)"),
});

export const RouteDetailsArgsSchema = z.object({
    route_id: z.string().describe("The ID of the route"),
});

export const OptimizationArgsSchema = z.object({
    algo_id: z.string().describe("The algorithm ID, e.g., 'circular_timetable', 'shift_sequence', 'driver_vehicle'"),
    params: z.record(z.string(), z.any()).optional().describe("Algorithm specific parameters in JSON format"),
    data_set_id: z.string().optional().describe("Optional Dataset ID context"),
});

export const TaskStatusArgsSchema = z.object({
    task_id: z.string().describe("The ID of the running task returned via scheduling_run_optimization"),
});

export const GanttDataArgsSchema = z.object({
    dataset_id: z.string().optional().describe("Dataset ID to fetch Gantt info for"),
    plan_id: z.string().optional().describe("Plan ID to fetch Gantt info for. One of dataset_id or plan_id must be provided"),
});
