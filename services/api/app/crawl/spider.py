import scrapy


class SchoolSpider(scrapy.Spider):
    name = "boardcheck_schools"

    def parse(self, response):
        for href in response.css("a::attr(href)").getall():
            if href.startswith("http"):
                yield {"link": href}
