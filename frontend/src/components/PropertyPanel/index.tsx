import { useEffect, useState } from 'react'
import {
  ColorPicker,
  Divider,
  Empty,
  Form,
  Input,
  InputNumber,
  Select,
  Switch,
  Tag,
  Typography,
} from 'antd'
import { useAppStore } from '../../store/useAppStore'
import type { SchemaProp } from '../../types'

/** 数组 / 对象类型：用 JSON 文本框编辑，本地草稿避免中途非法 JSON 打断输入 */
function JsonControl({
  value,
  onChange,
}: {
  value: unknown
  onChange: (next: unknown) => void
}) {
  const text = JSON.stringify(value ?? [], null, 2)
  const [draft, setDraft] = useState(text)

  useEffect(() => {
    // 代码侧变化（生成 / 取消 / 编辑）时同步文本框
    setDraft(text)
  }, [text])

  const commit = () => {
    try {
      onChange(JSON.parse(draft))
    } catch {
      // 非法 JSON 时恢复到代码中的当前值
      setDraft(text)
    }
  }

  return (
    <Input.TextArea
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      autoSize={{ minRows: 3, maxRows: 8 }}
      placeholder="请输入合法 JSON"
    />
  )
}

/** 根据 Schema 中 prop 的 type 渲染对应受控控件 */
function renderControl(
  prop: SchemaProp,
  value: unknown,
  onChange: (next: unknown) => void,
) {
  switch (prop.type) {
    case 'select':
      return (
        <Select
          value={value as string | number | undefined}
          onChange={onChange}
          options={prop.options}
          style={{ width: '100%' }}
        />
      )
    case 'boolean':
      return <Switch checked={Boolean(value)} onChange={onChange} />
    case 'number':
      return (
        <InputNumber
          value={value as number | undefined}
          onChange={(v) => onChange(v ?? 0)}
          style={{ width: '100%' }}
        />
      )
    case 'color':
      return (
        <ColorPicker
          value={typeof value === 'string' ? value : undefined}
          // 拖拽过程用 onChange 会高频改代码，这里只在选色结束时提交
          onChangeComplete={(color) => onChange(color.toHexString())}
        />
      )
    case 'array':
      return <JsonControl value={value} onChange={onChange} />
    default:
      return (
        <Input
          value={value === undefined || value === null ? '' : String(value)}
          onChange={(e) => onChange(e.target.value)}
        />
      )
  }
}

export default function PropertyPanel() {
  const currentSchema = useAppStore((s) => s.currentSchema)
  const propValues = useAppStore((s) => s.propValues)
  const setPropValue = useAppStore((s) => s.setPropValue)
  const isDirty = useAppStore((s) => s.currentCode !== s.savedCode)

  if (!currentSchema) {
    return (
      <div className="property-panel">
        <Empty description="暂无匹配的组件规范" />
      </div>
    )
  }

  return (
    <div className="property-panel">
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <Typography.Title level={5} style={{ marginTop: 0, marginBottom: 0 }}>
          {currentSchema.name} 属性
        </Typography.Title>
        {isDirty && <Tag color="orange">未保存</Tag>}
      </div>
      <Typography.Paragraph type="secondary" style={{ fontSize: 12, marginBottom: 0 }}>
        {currentSchema.description}
      </Typography.Paragraph>

      <Divider style={{ margin: '12px 0' }} />

      {/* 属性（Props）：Schema 决定控件，value 来自代码解析结果 */}
      <Form layout="vertical" size="small">
        {currentSchema.props.map((prop) => (
          <Form.Item key={prop.name} label={prop.label}>
            {renderControl(prop, propValues[prop.name], (next) =>
              setPropValue(prop.name, next),
            )}
          </Form.Item>
        ))}
      </Form>
      <Typography.Paragraph type="secondary" style={{ fontSize: 11, marginBottom: 0 }}>
        修改属性会同步写入代码，点击编辑器中的「保存」按钮后落库。
      </Typography.Paragraph>

      <Divider style={{ margin: '12px 0' }} />

      {/* 事件（Events） */}
      <div>
        <Typography.Text type="secondary">事件：</Typography.Text>
        {currentSchema.events.map((event) => (
          <Tag key={event.name}>{event.label}</Tag>
        ))}
      </div>

      {/* 插槽（Slots） */}
      <div style={{ marginTop: 8 }}>
        <Typography.Text type="secondary">插槽：</Typography.Text>
        {currentSchema.slots.map((slot) => (
          <Tag key={slot.name}>{slot.label}</Tag>
        ))}
      </div>
    </div>
  )
}
