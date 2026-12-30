import {useState} from 'react';
import {categoryValues,productValues} from '../lib/validation.js';
import {saveCategory,saveWithImages} from '../services/adminData.js';
import ImageField from './ImageField.jsx';
import {Field,Toggle,EditorDialog,SaveBar} from './FormParts.jsx';
export default function ContentEditor({table,record,categories,onClose,onSaved}) {
  const [draftId]=useState(()=>record?.id||crypto.randomUUID());
  const product=table==='products';
  const [values,setValues]=useState(record||{name:'',description:'',sort_order:'0',is_active:true,is_available:false,is_featured:false,category_id:categories[0]?.id||'',price:'',discount_price:'',pack:'',stock:0});
  const [preparing,setPreparing]=useState(false);
  const [image,setImage]=useState(undefined),[busy,setBusy]=useState(false),[error,setError]=useState('');
  const bind=name=>({value:values[name],onChange:value=>setValues(prev=>({...prev,[name]:value}))});
  const toggle=name=>({checked:values[name],onChange:bind(name).onChange});
  const [progress,setProgress]=useState(null);
  async function submit(event){
    event.preventDefault();if(busy || preparing)return;setBusy(true);setError('');setProgress(null);
    try{
      const data=product?productValues(values):categoryValues(values);
      if(!record)data.id=draftId;
      let warning='';
      if(product){const saved=await saveWithImages(table,record,data,{image_path:image},setProgress);warning=saved.warning;}
      else await saveCategory(record,data);
      onSaved(warning||'تغییرات ذخیره شد.');
    }catch(e){setError(e.message);}finally{setBusy(false);}
  }
  return <EditorDialog title={(record?'ویرایش ':'افزودن ')+(product?'محصول':'دسته')} busy={busy} onCancel={onClose}>
    <form onSubmit={submit}><fieldset disabled={busy} className="form-grid">
      <Field label={product?'نام محصول':'نام دسته'} {...bind('name')} required maxLength={product?120:90}/>
      <Field label="توضیح" {...bind('description')} area rows={2} maxLength={product?800:400}/>
      {product&&<><label>دستهٔ محصول<select value={values.category_id} onChange={e=>bind('category_id').onChange(e.target.value)} required>
        <option value="" disabled>انتخاب دسته</option>{categories.map(c=><option key={c.id} value={c.id}>{c.name}{!c.is_active?' (غیرفعال)':''}</option>)}</select></label>
        <div className="field-pair"><Field label="قیمت (تومان)" {...bind('price')} inputMode="numeric" required/><Field label="قیمت ویژه (اختیاری)" {...bind('discount_price')} inputMode="numeric"/></div>
        <div className="field-pair"><Field label="وزن بسته (مثلاً ۱ گرم)" {...bind('pack')} maxLength={50} required/><Field label="موجودی (تعداد بسته)" {...bind('stock')} inputMode="numeric" required/></div>
        <small>برای هر وزن، یک محصول با همان نام و دسته و وزن متفاوت اضافه کنید. محصول بدون موجودی را فعال ولی ناموجود بگذارید تا در فروشگاه دیده شود. برای فروش، تعداد بسته و گزینهٔ موجود را تنظیم کنید.</small>
        <ImageField label="عکس محصول" path={record?.image_path} change={image} onChange={setImage} onPreparing={setPreparing}/></>}
      <Field label="ترتیب نمایش" {...bind('sort_order')} inputMode="numeric" required/>
      <Toggle label="نمایش در فهرست عمومی" {...toggle('is_active')}/>
      {product&&<><Toggle label="موجود" {...toggle('is_available')}/><Toggle label="پیشنهاد ویژه" {...toggle('is_featured')}/></>}
    </fieldset><SaveBar progress={progress} busy={busy} preparing={preparing} error={error} onCancel={onClose}/></form></EditorDialog>;
}
