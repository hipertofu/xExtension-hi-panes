<?php
declare(strict_types=1);

/**
 * hi-panes: article list on the left, opened article on the right.
 * The article is never copied: it stays in place and CSS shows it in the right pane,
 * so every FreshRSS and hi-* button keeps working.
 */
final class HiPanesExtension extends Minz_Extension {
	#[\Override]
	public function init(): void {
		parent::init();
		$this->registerTranslates();
		$this->registerHook(Minz_HookType::JsVars, [$this, 'jsVars']);
		Minz_View::appendStyle($this->getFileUrl('hi-panes.css'));
		Minz_View::appendScript($this->getFileUrl('hi-panes.js'), cond: false, defer: true, async: false);
	}

	/** Below this window width (px), the normal one-column view is kept. */
	public function minWidth(): int {
		return max(600, min(2400, $this->getUserConfigurationInt('min_width') ?? 1000));
	}

	/** Default width of the article list, in % of the space next to the sidebar. */
	public function listWidth(): int {
		return max(20, min(70, $this->getUserConfigurationInt('list_width') ?? 38));
	}

	/**
	 * @param array<string,mixed> $vars
	 * @return array<string,mixed>
	 */
	public function jsVars(array $vars): array {
		$vars['hi_panes'] = [
			'minWidth' => $this->minWidth(),
			'listWidth' => $this->listWidth(),
			'i18n' => [
				'split_label' => _t('ext.hi_panes.js.split_label'),
				'split_title' => _t('ext.hi_panes.js.split_title'),
				'empty' => _t('ext.hi_panes.js.empty'),
			],
		];
		return $vars;
	}

	#[\Override]
	public function handleConfigureAction(): void {
		parent::handleConfigureAction();
		if (!Minz_Request::isPost()) {
			return;
		}
		if (!FreshRSS_Auth::isCsrfOk()) {
			Minz_Error::error(403);
			return;
		}
		$this->setUserConfigurationValue('min_width', max(600, min(2400, Minz_Request::paramInt('min_width') ?: 1000)));
		$this->setUserConfigurationValue('list_width', max(20, min(70, Minz_Request::paramInt('list_width') ?: 38)));
		Minz_Request::setGoodNotification(_t('ext.hi_panes.notif.saved'));
	}
}
