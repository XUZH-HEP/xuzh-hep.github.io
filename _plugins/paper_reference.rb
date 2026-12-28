# {% paper Bodas:2025vpb %} in a page prints a number such as [1], linked to that
# paper in the list on the same page, and puts the same number under the paper's tag.
# Papers are numbered in the order in which the text mentions them.
require "cgi"

class PaperReference < Liquid::Tag
  def initialize(tag, key, tokens)
    super
    @key = key.strip
  end

  def render(_context)
    %(<a class="paper-ref" href="##{@key}"></a>)
  end
end

Liquid::Template.register_tag("paper", PaperReference)

Jekyll::Hooks.register :pages, :post_render do |page|
  mark = %r{<a class="paper-ref" href="#([^"]+)"></a>}
  next unless page.output&.match?(mark)

  numbers = {}
  page.output.scan(mark).flatten.uniq.each do |key|
    # The end of the column with the tag, then the start of the paper itself
    entry = %r{(</div>\s*(?:<!--[^>]*-->\s*)?<div id="#{Regexp.escape(key)}".*?<div class="title">)(.*?)</div>}m
    title = page.output[entry, 2]
    raise "#{page.path}: {% paper #{key} %} is not in the list of papers on this page" unless title

    numbers[key] = [numbers.size + 1, CGI.escapeHTML(CGI.unescapeHTML(title.gsub(/<[^>]*>/, "").strip))]
    page.output = page.output.sub(entry) { |match| %(<div class="paper-number">[#{numbers[key][0]}]</div>#{match}) }
  end

  page.output = page.output.gsub(mark) do
    number, title = numbers[$1]
    %(<a class="paper-ref" href="##{$1}" title="#{title}">[#{number}]</a>)
  end
end
