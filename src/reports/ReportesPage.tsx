import React from 'react';
import { HugeiconsIcon } from '@hugeicons/react';
import { File02Icon, GlobalIcon, UserGroupIcon, UserIcon } from '@hugeicons/core-free-icons';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { PageHeader } from '@/components/page-header';
import { ReporteIndividualTab } from './components/ReporteIndividualTab';
import { ReporteGrupoTab } from './components/ReporteGrupoTab';
import { ReporteGeneralTab } from './components/ReporteGeneralTab';

export const ReportesPage: React.FC = () => (
  <div className="h-full overflow-y-auto bg-background p-4 sm:p-6 lg:p-8">
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-5 sm:gap-6">
      <PageHeader
        icon={File02Icon}
        title="Reportes oficiales"
        description="Informes de perifoneo con los recorridos GPS por día, por persona o por grupo."
      />

      <Tabs defaultValue="persona" className="gap-5">
        <TabsList>
          <TabsTrigger value="persona">
            <HugeiconsIcon icon={UserIcon} />
            Por persona
          </TabsTrigger>
          <TabsTrigger value="grupo">
            <HugeiconsIcon icon={UserGroupIcon} />
            Por grupo
          </TabsTrigger>
          <TabsTrigger value="general">
            <HugeiconsIcon icon={GlobalIcon} />
            General
          </TabsTrigger>
        </TabsList>
        <TabsContent value="persona">
          <ReporteIndividualTab />
        </TabsContent>
        <TabsContent value="grupo">
          <ReporteGrupoTab />
        </TabsContent>
        <TabsContent value="general">
          <ReporteGeneralTab />
        </TabsContent>
      </Tabs>
    </div>
  </div>
);

export default ReportesPage;
