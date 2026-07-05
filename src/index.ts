import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import axios from "axios";
import {
    CallToolRequestSchema,
    ErrorCode,
    ListToolsRequestSchema,
    McpError,
} from "@modelcontextprotocol/sdk/types.js";

const server = new Server(
    {
        name: "bus-scheduling-server",
        version: "1.0.0",
    },
    {
        capabilities: {
            tools: {},
        },
    }
);

import {
    RouteListArgsSchema,
    RouteDetailsArgsSchema,
    OptimizationArgsSchema,
    TaskStatusArgsSchema,
    GanttDataArgsSchema
} from "./types.js";
import { apiClient } from "./api.js";
import { z } from "zod";

// Error helper
function handleError(error: any, message: string) {
    if (axios.isAxiosError(error)) {
        return {
            content: [{ type: "text", text: `${message}: ${error.message} - ${JSON.stringify(error.response?.data || {})}` }],
            isError: true,
        };
    }
    return {
        content: [{ type: "text", text: `${message}: ${error instanceof Error ? error.message : String(error)}` }],
        isError: true,
    };
}

// 1. Tool Registration
server.setRequestHandler(ListToolsRequestSchema, async () => {
    return {
        tools: [
            {
                name: "scheduling_get_kpi",
                description: "Fetch key performance indicators (KPIs) like vehicle status, total departures, punctuality rate.",
                inputSchema: { type: "object", properties: {} },
            },
            {
                name: "scheduling_get_trends",
                description: "Get passenger flow trends for recent dates.",
                inputSchema: { type: "object", properties: {} },
            },
            {
                name: "scheduling_list_routes",
                description: "List all active bus routes with optional filtering by dataset or company.",
                inputSchema: {
                    type: "object",
                    properties: {
                        company: { type: "string", description: "Filter by company name" },
                        dataset_id: { type: "string", description: "Filter by dataset ID" },
                        skip: { type: "number", description: "Number of records to skip for pagination (default: 0)" },
                        limit: { type: "number", description: "Maximum number of records to return (default: 100)" }
                    }
                },
            },
            {
                name: "scheduling_get_route_details",
                description: "Get details of a specific route including stations and departures by route ID.",
                inputSchema: {
                    type: "object",
                    properties: {
                        route_id: { type: "string", description: "The ID of the route" }
                    },
                    required: ["route_id"],
                },
            },
            {
                name: "scheduling_list_plans",
                description: "List all algorithmically generated scheduling plans.",
                inputSchema: { type: "object", properties: {} },
            },
            {
                name: "scheduling_get_gantt_data",
                description: "Get plan tasks formatted as Gantt chart data by dataset or plan ID.",
                inputSchema: {
                    type: "object",
                    properties: {
                        dataset_id: { type: "string" },
                        plan_id: { type: "string" }
                    }
                },
            },
            {
                name: "scheduling_get_optimization_algorithms",
                description: "List available scheduling optimization algorithms (e.g., circular timetable, shift sequence).",
                inputSchema: { type: "object", properties: {} },
            },
            {
                name: "scheduling_run_optimization",
                description: "Trigger an optimization task with a specific algo_id and parameters. Returns a task ID.",
                inputSchema: {
                    type: "object",
                    properties: {
                        algo_id: { type: "string" },
                        params: { type: "object" },
                        data_set_id: { type: "string" }
                    },
                    required: ["algo_id"],
                },
            },
            {
                name: "scheduling_get_optimization_status",
                description: "Get the status (running, completed, failed) of a specific optimization task by its task ID.",
                inputSchema: {
                    type: "object",
                    properties: {
                        task_id: { type: "string" }
                    },
                    required: ["task_id"],
                },
            }
        ],
    };
});

// 2. Tool Execution
server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const { name, arguments: args } = request.params;

    try {
        switch (name) {
            case "scheduling_get_kpi": {
                const response = await apiClient.get('/dashboard/kpi');
                return { content: [{ type: "text", text: JSON.stringify(response.data, null, 2) }] };
            }

            case "scheduling_get_trends": {
                const response = await apiClient.get('/dashboard/trends');
                return { content: [{ type: "text", text: JSON.stringify(response.data, null, 2) }] };
            }

            case "scheduling_list_routes": {
                const parsed = RouteListArgsSchema.parse(args || {});
                const response = await apiClient.get('/routes/routes', { params: parsed });
                return { content: [{ type: "text", text: JSON.stringify(response.data, null, 2) }] };
            }

            case "scheduling_get_route_details": {
                const { route_id } = RouteDetailsArgsSchema.parse(args);
                // We fetch route base details, stations, and departures to get a complete view.
                const [routeRes, stationsRes, departuresRes] = await Promise.all([
                    apiClient.get(`/routes/routes/${route_id}`),
                    apiClient.get(`/routes/routes/${route_id}/stations`),
                    apiClient.get(`/routes/routes/${route_id}/departures`),
                ]);

                return {
                    content: [{
                        type: "text",
                        text: JSON.stringify({
                            route: routeRes.data,
                            stations: stationsRes.data,
                            departures: departuresRes.data
                        }, null, 2)
                    }]
                };
            }

            case "scheduling_list_plans": {
                const response = await apiClient.get('/plans/');
                return { content: [{ type: "text", text: JSON.stringify(response.data, null, 2) }] };
            }

            case "scheduling_get_gantt_data": {
                const parsed = GanttDataArgsSchema.parse(args || {});
                if (parsed.dataset_id) {
                    const response = await apiClient.get(`/plans/by-dataset/${parsed.dataset_id}/tasks`);
                    return { content: [{ type: "text", text: JSON.stringify(response.data, null, 2) }] };
                } else if (parsed.plan_id) {
                    const response = await apiClient.get(`/plans/${parsed.plan_id}/tasks`);
                    return { content: [{ type: "text", text: JSON.stringify(response.data, null, 2) }] };
                } else {
                    throw new McpError(ErrorCode.InvalidParams, "Must provide dataset_id or plan_id");
                }
            }

            case "scheduling_get_optimization_algorithms": {
                const response = await apiClient.get('/optimization/algorithms');
                return { content: [{ type: "text", text: JSON.stringify(response.data, null, 2) }] };
            }

            case "scheduling_run_optimization": {
                const parsed = OptimizationArgsSchema.parse(args);
                const response = await apiClient.post('/optimization/run', parsed);
                return { content: [{ type: "text", text: JSON.stringify(response.data, null, 2) }] };
            }

            case "scheduling_get_optimization_status": {
                const { task_id } = TaskStatusArgsSchema.parse(args);
                const response = await apiClient.get(`/optimization/status/${task_id}`);
                return { content: [{ type: "text", text: JSON.stringify(response.data, null, 2) }] };
            }

            default:
                throw new McpError(ErrorCode.MethodNotFound, `Unknown tool: ${name}`);
        }
    } catch (error) {
        if (error instanceof z.ZodError) {
            throw new McpError(ErrorCode.InvalidParams, `Invalid params: ${error.message}`);
        }
        return handleError(error, `Error executing ${name}`);
    }
});

async function run() {
    const transport = new StdioServerTransport();
    await server.connect(transport);
    console.error("Bus Scheduling MCP server running on stdio");
}

run().catch((error) => {
    console.error("Server error:", error);
    process.exit(1);
});
