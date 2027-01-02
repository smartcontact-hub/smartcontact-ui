import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucidePanelLeft } from '@ng-icons/lucide';
import { HlmButton, provideBrnButtonConfig } from '@spartan-ng/helm/button';
import { HlmSidebarService } from './hlm-sidebar.service';

@Component({
	selector: 'button[hlmSidebarTrigger]',
	exportAs: 'hlmSidebarTrigger',
	imports: [NgIcon],
	providers: [provideIcons({ lucidePanelLeft }), provideBrnButtonConfig({ variant: 'ghost', size: 'icon-sm' })],
	changeDetection: ChangeDetectionStrategy.OnPush,
	hostDirectives: [{ directive: HlmButton, inputs: ['variant', 'size'] }],
	host: {
		'data-slot': 'sidebar-trigger',
		'data-sidebar': 'trigger',
		'(click)': '_onClick()',
	},
	template: `
		<ng-icon name="lucidePanelLeft" />
		<span class="sr-only">{{ srOnlyText() }}</span>
	`,
})
export class HlmSidebarTrigger {
	private readonly _sidebarService = inject(HlmSidebarService);

	public readonly srOnlyText = input<string>('Mostrar u ocultar el menú');

	protected _onClick(): void {
		this._sidebarService.toggleSidebar();
	}
}
