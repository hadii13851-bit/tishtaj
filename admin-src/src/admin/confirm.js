import {el} from '../components/dom.js';

export function confirmRemoval(message) {
  return new Promise(resolve => {
    const trigger = document.activeElement;
    const titleId = 'confirm-' + crypto.randomUUID();
    const cancel = el('button', {className:'secondary', type:'button'}, 'انصراف');
    const remove = el('button', {className:'danger', type:'button'}, 'حذف');
    const dialog = el('dialog', {className:'menu-dialog confirmation', 'aria-labelledby':titleId},
      el('h2', {id:titleId}, 'تأیید حذف'), el('p', {}, message), el('div', {className:'actions'}, cancel, remove));
    let accepted = false;
    cancel.onclick = () => dialog.close();
    remove.onclick = () => { accepted = true; dialog.close(); };
    dialog.addEventListener('close', () => {
      dialog.remove();
      if (trigger?.isConnected) trigger.focus({preventScroll:true});
      resolve(accepted);
    }, {once:true});
    document.body.append(dialog);
    dialog.showModal();
    cancel.focus();
  });
}
