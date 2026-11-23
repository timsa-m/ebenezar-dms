import { TodoistClient } from './client';
import { FIVE_PROJECT_TEMPLATES, FREE_PLAN_LIMITS } from './constants';
import { saveIntegrationProjects, getActiveConnection } from './store';
import { IntegrationProjectRecord } from '@/types/todoist.types';

export interface ProvisioningResult {
  success: boolean;
  projectsCreated: number;
  projectsReused: number;
  sectionsCreated: number;
  mappedProjects: { id: string; name: string; module: string; sectionsCount: number }[];
  error?: string;
}

/**
 * Provisions or maps the exact 5-Project Free Team Workspace Template and 20 sections.
 */
export async function provisionFiveProjectsTemplate(
  client: TodoistClient
): Promise<ProvisioningResult> {
  try {
    const existingProjects = await client.getProjects();
    const conn = await getActiveConnection();
    const connectionId = conn?.id || 'default';

    let projectsCreated = 0;
    let projectsReused = 0;
    let sectionsCreated = 0;
    const mappedProjectsSummary: { id: string; name: string; module: string; sectionsCount: number }[] = [];
    const dbProjectRecords: Partial<IntegrationProjectRecord>[] = [];

    for (const template of FIVE_PROJECT_TEMPLATES) {
      // Find matching project
      let matchedProject = existingProjects.find(
        (p) =>
          p.name.toLowerCase().trim() === template.name.toLowerCase().trim() ||
          p.name.toLowerCase().includes(template.name.toLowerCase().slice(0, 15))
      );

      // If not found and below free limit of 5 projects, create it
      if (!matchedProject) {
        if (existingProjects.length + projectsCreated < FREE_PLAN_LIMITS.MAX_PROJECTS) {
          try {
            matchedProject = await client.createProject(template.name);
            projectsCreated++;
          } catch (createErr) {
            console.warn(`[provisionFiveProjectsTemplate] Could not create project "${template.name}":`, createErr);
          }
        } else {
          console.warn(`[provisionFiveProjectsTemplate] Cannot create "${template.name}": 5-project limit reached.`);
        }
      } else {
        projectsReused++;
      }

      if (!matchedProject) {
        // Fallback to first existing project if quota maxed
        matchedProject = existingProjects[0];
      }

      if (matchedProject) {
        // Provision sections for this project
        const existingSections = await client.getSections(matchedProject.id);
        const existingSectionNames = new Set(existingSections.map((s) => s.name.toLowerCase().trim()));

        let currentSectionsCount = existingSections.length;
        for (const secName of template.sections) {
          if (!existingSectionNames.has(secName.toLowerCase().trim())) {
            if (currentSectionsCount < FREE_PLAN_LIMITS.MAX_SECTIONS_PER_PROJECT) {
              try {
                await client.createSection(matchedProject.id, secName);
                sectionsCreated++;
                currentSectionsCount++;
              } catch (secErr) {
                console.warn(`[provisionFiveProjectsTemplate] Error creating section "${secName}":`, secErr);
              }
            }
          }
        }

        dbProjectRecords.push({
          connection_id: connectionId,
          todoist_project_id: matchedProject.id,
          todoist_project_name: matchedProject.name,
          associated_module: template.module as any,
          is_active: true,
          configuration_metadata: {
            templateKey: template.key,
            sections: template.sections,
          },
        });

        mappedProjectsSummary.push({
          id: matchedProject.id,
          name: matchedProject.name,
          module: template.module,
          sectionsCount: currentSectionsCount,
        });
      }
    }

    if (dbProjectRecords.length > 0) {
      await saveIntegrationProjects(dbProjectRecords);
    }

    return {
      success: true,
      projectsCreated,
      projectsReused,
      sectionsCreated,
      mappedProjects: mappedProjectsSummary,
    };
  } catch (err: any) {
    console.error('[provisionFiveProjectsTemplate] Provisioning error:', err);
    return {
      success: false,
      projectsCreated: 0,
      projectsReused: 0,
      sectionsCreated: 0,
      mappedProjects: [],
      error: err.message || 'Provisioning failed',
    };
  }
}
